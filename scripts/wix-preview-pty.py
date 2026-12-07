#!/usr/bin/env python3
"""Run Wix CLI for Sites publish/preview commands through a controlled PTY."""
import errno
import json
import fcntl
import os
import pty
import re
import select
import signal
import struct
import sys
import termios
import time

ANSI_RE = re.compile(r"\x1b\[[0-?]*[ -/]*[@-~]")
PREVIEW_SELECTOR_RE = re.compile(r"What would you like to preview\?", re.IGNORECASE)
PUBLISH_SELECTOR_RE = re.compile(r"What would you like to publish\?", re.IGNORECASE)
REMOTE_SOURCE_RE = re.compile(r"(?:Latest commit from\s+(?:origin/)?[^\s]+|Remote\s*-\s*default branch)", re.IGNORECASE)
DEFAULT_BRANCH_SOURCE_RE = re.compile(r"(?:Latest commit from\s+(?:(?:origin/)?main\b|the default branch)|Remote\s*-\s*default branch)", re.IGNORECASE)
LOCAL_SOURCE_RE = re.compile(r"Local code", re.IGNORECASE)
PREVIEW_URL_RE = re.compile(r"https?://wix\.to/[A-Za-z0-9]+", re.IGNORECASE)
SOURCE_SELECTION_ACK_RE = re.compile(r"(?:✔|✓)\s*(?:Local code|Remote\s*-\s*default branch|Latest commit from\s+(?:(?:origin/)?main\b|the default branch))", re.IGNORECASE)
PREVIEW_START_RE = re.compile(r"Creating preview deployment", re.IGNORECASE)
PREVIEW_SUCCESS_RE = re.compile(
    r"Your preview deployment is now available at", re.IGNORECASE
)
PUBLISH_CONFIRM_RE = re.compile(
    r"(?:press\s+['\"]?y['\"]?|are you sure.{0,100}publish|confirm.{0,100}publish|continue.{0,100}publish)",
    re.IGNORECASE,
)
PUBLISHED_SITE_URL_RE = re.compile(
    r"https?://(?:www\.)?marianmadrid\.es(?:/[^\s]*)?",
    re.IGNORECASE,
)
PIPELINE_ERROR_RE = re.compile(
    r"(?:PUBLISH_PIPELINE_TASK_NOT_FOUND|Failed to get deployment pipeline details)",
    re.IGNORECASE,
)
TIMEOUT_SECONDS = 720
SELECTION_TIMEOUT_SECONDS = 90
SELECTION_ACK_TIMEOUT_SECONDS = 45
SELECTION_SUBMIT_DELAY_SECONDS = 0.75
TERMINAL_ROWS = 40
TERMINAL_COLUMNS = 120


def clean_output(raw: str) -> str:
    text = ANSI_RE.sub("", raw).replace("\r", "\n")
    return "".join(ch for ch in text if ch in "\n\t" or ord(ch) >= 32)


def selector_ready(text: str, command: str) -> bool:
    selector = PUBLISH_SELECTOR_RE if command == "publish" else PREVIEW_SELECTOR_RE
    return bool(
        selector.search(text)
        and DEFAULT_BRANCH_SOURCE_RE.search(text)
        and LOCAL_SOURCE_RE.search(text)
    )

def highlighted_source(text: str) -> str | None:
    """Return the latest option marked by the CLI cursor after ANSI cleanup."""
    selected = None
    for line in text.splitlines():
        match = re.match(r"^\s*[❯●]\s*(.*?)\s*$", line)
        if not match:
            continue
        option = match.group(1)
        if REMOTE_SOURCE_RE.fullmatch(option) or DEFAULT_BRANCH_SOURCE_RE.fullmatch(option):
            selected = "remote"
        elif LOCAL_SOURCE_RE.fullmatch(option):
            selected = "local"
    return selected



def wait_for_highlighted_source(
    master_fd: int,
    output: bytearray,
    transcript,
    requested_source: str,
    timeout_seconds: float = 5,
) -> bool:
    """Wait for the PTY to redraw the requested selector option as highlighted."""
    deadline = time.monotonic() + timeout_seconds
    while time.monotonic() < deadline:
        readable, _, _ = select.select([master_fd], [], [], 0.2)
        if not readable:
            continue
        try:
            chunk = os.read(master_fd, 8192)
        except OSError as error:
            if error.errno == errno.EIO:
                return False
            raise
        if not chunk:
            return False
        transcript.write(chunk)
        transcript.flush()
        sys.stdout.buffer.write(chunk)
        sys.stdout.buffer.flush()
        output.extend(chunk)
        text = clean_output(output.decode("utf-8", errors="replace"))
        if highlighted_source(text) == requested_source:
            return True
    return False


def preview_url(text: str) -> str | None:
    match = PREVIEW_URL_RE.search(text)
    return match.group(0).rstrip(".,);]") if match else None


def wix_request_id(text: str) -> str | None:
    """Extract a Wix request identifier from CLI diagnostics when Wix exposes one."""
    patterns = (
        r"(?:Wix\s+)?Request[\s_-]*ID\s*[:=]\s*([A-Za-z0-9][A-Za-z0-9._:-]{5,})",
        r"[\"']requestId[\"']\s*:\s*[\"']([A-Za-z0-9][A-Za-z0-9._:-]{5,})[\"']",
    )
    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            return match.group(1).rstrip(".,);]")
    return None


def published_site_url(text: str) -> str | None:
    matches = PUBLISHED_SITE_URL_RE.findall(text)
    return matches[-1].rstrip(".,);]") if matches else None


def preview_environment(source: dict[str, str]) -> dict[str, str]:
    """Build a child-only environment that permits Wix's interactive PTY."""
    env = source.copy()
    env["CI"] = "false"
    env["GITHUB_ACTIONS"] = "false"
    for key in (
        "GITHUB_WORKFLOW",
        "GITHUB_RUN_ID",
        "GITHUB_JOB",
        "GITHUB_ACTION",
        "GITHUB_ACTION_PATH",
        "GITHUB_STEP_SUMMARY",
    ):
        env.pop(key, None)
    env["TERM"] = "xterm-256color"
    env["FORCE_COLOR"] = "1"
    env["COLUMNS"] = str(TERMINAL_COLUMNS)
    env["LINES"] = str(TERMINAL_ROWS)
    return env


def set_terminal_size(fd: int) -> None:
    fcntl.ioctl(
        fd,
        termios.TIOCSWINSZ,
        struct.pack("HHHH", TERMINAL_ROWS, TERMINAL_COLUMNS, 0, 0),
    )


def terminate_child(pid: int) -> None:
    try:
        os.killpg(pid, signal.SIGTERM)
    except ProcessLookupError:
        return
    deadline = time.monotonic() + 3
    while time.monotonic() < deadline:
        try:
            waited, _ = os.waitpid(pid, os.WNOHANG)
            if waited:
                return
        except ChildProcessError:
            return
        time.sleep(0.1)
    try:
        os.killpg(pid, signal.SIGKILL)
    except ProcessLookupError:
        pass
    try:
        os.waitpid(pid, 0)
    except ChildProcessError:
        pass


def self_test() -> None:
    preview_selector = clean_output(
        "What would you like to preview?\n"
        "❯ Remote - default branch\n"
        "  Local code"
    )
    publish_selector = clean_output(
        "What would you like to publish?\n"
        "❯ Remote - default branch\n"
        "  Local code"
    )
    preview_default_branch_selector = clean_output(
        "What would you like to preview?\\n"
        "❯ Latest commit from the default branch\\n"
        "  Local code"
    )
    preview_success = clean_output(
        "Creating preview deployment...\n"
        "Your preview deployment is now available at http://wix.to/DEMO123"
    )
    publish_confirmation = clean_output(
        "Preview: https://wix.to/DEMO123\n"
        "If you're sure you want to publish, press y"
    )
    publish_continue_confirmation = clean_output(
        "Continue with publish?\n"
        "(Y/n)"
    )
    publish_success = clean_output(
        "Site published successfully: https://www.marianmadrid.es"
    )
    ansi_publish_selector = (
        "\x1b[36m?\x1b[39m \x1b[1mWhat would you like to publish?\x1b[22m "
        "\x1b[90m›\x1b[39m \x1b[90m- Use arrow-keys. Return to submit.\x1b[39m\n"
        "\x1b[36m❯\x1b[39m   \x1b[36m\x1b[4m\x1b[36mRemote - default branch\x1b[39m"
        "\x1b[36m\x1b[39m\x1b[24m\x1b[90m\x1b[39m\n"
        "    \x1b[36mLocal code\x1b[39m\x1b[90m\x1b[39m"
    )
    clean_ansi_publish_selector = clean_output(ansi_publish_selector)
    assert selector_ready(clean_ansi_publish_selector, "publish")
    assert highlighted_source(clean_ansi_publish_selector) == "remote"
    ansi_preview_selector = (
        "What would you like to preview?\n"
        "\x1b[?25l\x1b[94m●\x1b[39m \x1b[94mLatest commit from the default branch\x1b[39m\n"
        "\x1b[94m○\x1b[39m Local code"
    )
    clean_ansi_preview_selector = clean_output(ansi_preview_selector)
    assert selector_ready(clean_ansi_preview_selector, "preview")
    assert highlighted_source(clean_ansi_preview_selector) == "remote"
    selector_cursor_moved = clean_output(
        "What would you like to preview?\n"
        "❯ Remote - default branch\n"
        "  Local code\n"
        "❯ Local code"
    )
    assert highlighted_source(selector_cursor_moved) == "local"
    assert selector_ready(preview_selector, "preview")
    assert selector_ready(publish_selector, "publish")
    assert DEFAULT_BRANCH_SOURCE_RE.search(publish_selector)
    assert DEFAULT_BRANCH_SOURCE_RE.search(preview_selector)
    assert DEFAULT_BRANCH_SOURCE_RE.search(preview_default_branch_selector)
    assert SOURCE_SELECTION_ACK_RE.search("✔ Local code")
    assert SOURCE_SELECTION_ACK_RE.search("✔ Remote - default branch")
    assert SOURCE_SELECTION_ACK_RE.search("✔ Latest commit from origin/main")
    assert PREVIEW_START_RE.search("Creating preview deployment...")
    assert PREVIEW_SUCCESS_RE.search(preview_success)
    assert preview_url(preview_success) == "http://wix.to/DEMO123"
    assert preview_url("Your preview deployment is now available at https://wix.to/DEMO123") == "https://wix.to/DEMO123"
    assert PUBLISH_CONFIRM_RE.search(publish_confirmation)
    assert PUBLISH_CONFIRM_RE.search(publish_continue_confirmation)
    assert published_site_url(publish_success) == "https://www.marianmadrid.es"
    assert not preview_url("NonInteractiveTerminal https://github.com/example")
    assert PIPELINE_ERROR_RE.search("Code: PUBLISH_PIPELINE_TASK_NOT_FOUND")
    assert PIPELINE_ERROR_RE.search("Failed to get deployment pipeline details.")
    assert wix_request_id("Wix Request ID: 1796640564.976156910211489") == "1796640564.976156910211489"
    assert wix_request_id('{"requestId":"req_1234567890"}') == "req_1234567890"
    assert wix_request_id("No request identifier was returned") is None
    assert not PREVIEW_SUCCESS_RE.search(
        "Preview failed: PUBLISH_PIPELINE_TASK_NOT_FOUND"
    )
    child_env = preview_environment({
        "CI": "true",
        "GITHUB_ACTIONS": "true",
        "GITHUB_WORKFLOW": "workflow",
        "GITHUB_RUN_ID": "123",
        "GITHUB_JOB": "preview",
        "GITHUB_ACTION": "step",
        "GITHUB_ACTION_PATH": "/tmp/action",
        "GITHUB_STEP_SUMMARY": "/tmp/summary",
        "PATH": "/usr/bin",
    })
    assert child_env["CI"] == "false"
    assert child_env["GITHUB_ACTIONS"] == "false"
    assert all(
        key not in child_env
        for key in (
            "GITHUB_WORKFLOW",
            "GITHUB_RUN_ID",
            "GITHUB_JOB",
            "GITHUB_ACTION",
            "GITHUB_ACTION_PATH",
            "GITHUB_STEP_SUMMARY",
        )
    )
    assert child_env["PATH"] == "/usr/bin"
    print("Wix CLI for Sites PTY controller self-test: PASS")


def run_cli(command: str, preview_source: str = "local") -> None:
    if command not in ("preview", "publish"):
        raise ValueError("Unsupported Wix CLI command")
    if preview_source not in ("local", "remote") or (command == "publish" and preview_source != "local"):
        raise ValueError("Unsupported Wix CLI source selection")

    env = preview_environment(os.environ)
    os.environ.clear()
    os.environ.update(env)

    window = struct.pack("HHHH", TERMINAL_ROWS, TERMINAL_COLUMNS, 0, 0)
    pid, master_fd = pty.fork()
    if pid == 0:
        fcntl.ioctl(0, termios.TIOCSWINSZ, window)
        os.execvp("wix", ["wix", command])

    set_terminal_size(master_fd)
    print(f"[{command}] Launching pinned Wix CLI for Sites in a controlling PTY.", flush=True)
    output = bytearray()
    selected_source = False
    selection_submitted = False
    confirmation_sent = False
    preview_started = False
    preview_success = False
    pipeline_task_missing = False
    selection_sent_at = None
    process_exit_code = None
    started = time.monotonic()
    selection_deadline = started + SELECTION_TIMEOUT_SECONDS
    deadline = started + TIMEOUT_SECONDS
    log_path = os.environ.get("WIX_PUBLISH_LOG_PATH" if command == "publish" else "WIX_PREVIEW_LOG_PATH") or ("wix-publish.log" if command == "publish" else "wix-preview.log")

    try:
        with open(log_path, "wb") as transcript:
            while time.monotonic() < deadline:
                readable, _, _ = select.select([master_fd], [], [], 0.25)
                if readable:
                    try:
                        chunk = os.read(master_fd, 8192)
                    except OSError as error:
                        if error.errno == errno.EIO:
                            chunk = b""
                        else:
                            raise

                    if chunk:
                        transcript.write(chunk)
                        transcript.flush()
                        # Keep raw PTY redraws in the artifact only. Wix CLI uses
                        # cursor-addressed updates; forwarding them makes one prompt
                        # appear as a repeated loop in GitHub Actions logs.
                        output.extend(chunk)
                        text = clean_output(output.decode("utf-8", errors="replace"))

                        if PIPELINE_ERROR_RE.search(text) and command == "preview":
                            pipeline_task_missing = True
                            raise RuntimeError(
                                "WIX_PREVIEW_PIPELINE_TASK_NOT_FOUND: Wix CLI could not retrieve the "
                                "Preview deployment pipeline (PUBLISH_PIPELINE_TASK_NOT_FOUND). The "
                                "deployment state and cleanup are unconfirmed; no automatic retry is "
                                "performed. Inspect the Wix Request ID and deployment status."
                            )

                        if PIPELINE_ERROR_RE.search(text) and command == "publish":
                            # Wix CLI asks for feedback after this deployment failure.
                            # Decline it so the runner exits with the actual deployment error.
                            os.write(master_fd, b"n\r")
                            raise RuntimeError(
                                "Wix production publish failed with PUBLISH_PIPELINE_TASK_NOT_FOUND. "
                                "The CLI reported a temporary deployment-pipeline system error."
                            )

                        if not selected_source and selector_ready(text, command):
                            if command == "preview" and preview_source == "remote":
                                if not DEFAULT_BRANCH_SOURCE_RE.search(text):
                                    raise RuntimeError(
                                        "Wix Preview did not offer the Remote - default branch source."
                                    )
                                # Ink's interactive selector can render before its input handler is
                                # ready. Let the prompt settle before submitting Return exactly once.
                                time.sleep(SELECTION_SUBMIT_DELAY_SECONDS)
                                os.write(master_fd, b"\r")
                                selection_sent_at = time.monotonic()
                                print(
                                    "\n[preview] Submitted Return once for Remote - default branch after selector settle; waiting for Wix CLI acknowledgement.",
                                    flush=True,
                                )
                            elif command == "preview":
                                # The tested PR/commit is checked out locally.
                                os.write(master_fd, b"\x1b[B")
                                time.sleep(0.2)
                                os.write(master_fd, b"\r")
                                selection_sent_at = time.monotonic()
                                print(
                                    "\n[preview] Submitted Enter for Local code; waiting for Wix CLI acknowledgement.",
                                    flush=True,
                                )
                            if current_source != requested_source:
                                arrow = b"\x1b[A" if requested_source == "remote" else b"\x1b[B"
                                os.write(master_fd, arrow)
                                if not wait_for_highlighted_source(
                                    master_fd, output, transcript, requested_source
                                ):
                                    raise RuntimeError(
                                        f"Wix CLI {command} selector did not highlight the requested {requested_source} source after navigation."
                                    )
                            os.write(master_fd, b"\r")
                            selection_sent_at = time.monotonic()
                            selection_submitted = True
                            print(
                                f"\n[{command}] Submitted Enter for the highlighted {requested_source} source; waiting for Wix CLI acknowledgement.",
                                flush=True,
                            )

                        if (
                            selection_submitted
                            and not selected_source
                            and SOURCE_SELECTION_ACK_RE.search(text)
                        ):
                            selected_source = True
                            print(
                                "\n[preview] Wix CLI acknowledged the selected source; waiting for deployment-start confirmation.",
                                flush=True,
                            )

                        if (
                            command == "publish"
                            and selected_source
                            and not confirmation_sent
                            and PUBLISH_CONFIRM_RE.search(text)
                        ):
                            os.write(master_fd, b"y\r")
                            confirmation_sent = True
                            print(
                                "\n[publish] Sent the explicitly gated production-publish confirmation.",
                                flush=True,
                            )

                        if command == "preview" and not preview_started and PREVIEW_START_RE.search(text):
                            preview_started = True
                            print("\n[preview] Wix CLI acknowledged the source and started deployment.", flush=True)

                        if command == "preview" and PREVIEW_SUCCESS_RE.search(text) and preview_url(text):
                            preview_started = True
                            preview_success = True
                            print("\n[preview] Wix reported Preview deployment ready.", flush=True)
                            break
                    elif process_exit_code is not None:
                        break

                elif process_exit_code is not None:
                    # Drain the PTY after process exit so a final published URL or
                    # success line cannot be lost in the kernel's terminal buffer.
                    break

                if process_exit_code is None:
                    waited, status = os.waitpid(pid, os.WNOHANG)
                    if waited:
                        process_exit_code = os.waitstatus_to_exitcode(status)

                if not selection_submitted and time.monotonic() >= selection_deadline:
                    raise TimeoutError(
                        f"Wix CLI did not display the documented {command} source selector "
                        "and both source options within 90 seconds."
                    )

                if (
                    selection_submitted
                    and not selected_source
                    and selection_sent_at is not None
                    and time.monotonic() - selection_sent_at >= SELECTION_ACK_TIMEOUT_SECONDS
                ):
                    raise TimeoutError(
                        f"Wix CLI did not acknowledge the submitted {command} source selection "
                        "within 45 seconds; no selected-source confirmation was received."
                    )

                if (
                    command == "preview"
                    and selected_source
                    and not preview_started
                    and selection_sent_at is not None
                    and time.monotonic() - selection_sent_at >= PREVIEW_DEPLOYMENT_ACK_TIMEOUT_SECONDS
                ):
                    raise TimeoutError(
                        "Wix CLI acknowledged the selected Preview source but did not confirm "
                        "deployment startup within 120 seconds."
                    )

            if process_exit_code is None:
                waited, status = os.waitpid(pid, os.WNOHANG)
                if waited:
                    process_exit_code = os.waitstatus_to_exitcode(status)

            if command == "preview" and process_exit_code is None and preview_success:
                # The Preview is already deployed; stop only the local CLI process.
                terminate_child(pid)
                process_exit_code = 0

            if process_exit_code is None:
                raise TimeoutError(f"Wix CLI {command} did not complete within {TIMEOUT_SECONDS // 60} minutes.")
            if process_exit_code != 0:
                raise RuntimeError(f"Wix CLI {command} exited with status {process_exit_code}.")

            final_text = clean_output(output.decode("utf-8", errors="replace"))
            if not selected_source:
                raise RuntimeError(f"Wix CLI {command} source was not explicitly selected.")

            if command == "preview":
                final_url = preview_url(final_text)
                if not preview_success or not final_url:
                    raise RuntimeError(
                        "Wix CLI exited successfully but did not emit both the "
                        "documented Preview-ready message and a verifiable wix.to URL."
                    )
                with open("wix-preview-url.txt", "w", encoding="utf-8") as url_file:
                    url_file.write(final_url + "\n")
                print(f"\nWix Preview created successfully: {final_url}", flush=True)
            else:
                final_url = published_site_url(final_text)
                if not confirmation_sent:
                    raise RuntimeError(
                        "Wix publish exited without the expected explicit confirmation prompt."
                    )
                if not final_url:
                    raise RuntimeError(
                        "Wix publish exited successfully but did not emit the Marian Madrid published URL."
                    )
                with open("wix-publish-url.txt", "w", encoding="utf-8") as url_file:
                    url_file.write(final_url + "\n")
                print(f"\nWix site published successfully: {final_url}", flush=True)
    except Exception as error:
        controller_error = str(error)
        if process_exit_code is None:
            terminate_child(pid)
        diagnostic_text = clean_output(output.decode("utf-8", errors="replace"))
        request_id = wix_request_id(diagnostic_text)
        diagnostic = {
            "command": command,
            "errorType": type(error).__name__,
            "errorMessage": str(error),
            "requestId": request_id,
            "sourceSelected": selected_source,
            "previewStarted": preview_started,
            "previewReady": preview_success,
            "pipelineTaskMissing": pipeline_task_missing,
            "deploymentState": "UNCONFIRMED" if pipeline_task_missing else "UNKNOWN",
        }
        with open("wix-preview-diagnostics.json", "w", encoding="utf-8") as report:
            json.dump(diagnostic, report, ensure_ascii=False, indent=2)
            report.write("\n")
        if request_id:
            print(f"[{command}] Wix Request ID: {request_id}", flush=True)
        else:
            print(f"[{command}] Wix Request ID: NOT_EXPOSED_IN_CLI_OUTPUT", flush=True)
        with open(log_path, "a", encoding="utf-8") as transcript:
            transcript.write("\n[controller] " + str(error) + "\n")
            if command == "preview" and pipeline_task_missing:
                transcript.write("WIX_PREVIEW_PIPELINE_TASK_NOT_FOUND\n")
            if (
                command == "preview"
                and isinstance(error, TimeoutError)
                and "did not complete within" in str(error)
                and preview_started
            ):
                transcript.write("WIX_PREVIEW_RETRYABLE_TIMEOUT\n")
        raise
    finally:
        try:
            final_log = clean_output(output.decode("utf-8", errors="replace"))
            if controller_error:
                final_log += "\n[controller] " + controller_error + "\n"
                if command == "preview" and retryable_pipeline_error:
                    final_log += "WIX_PREVIEW_RETRYABLE_PIPELINE_ERROR\n"
            with open(log_path, "w", encoding="utf-8") as transcript:
                transcript.write(final_log)
        finally:
            os.close(master_fd)


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        self_test()
    elif "--publish" in sys.argv:
        run_cli("publish")
    elif "--remote-preview" in sys.argv:
        run_cli("preview", "remote")
    else:
        run_cli("preview")
