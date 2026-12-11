FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY services/aeat_gateway/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt
COPY services /app/services
COPY docs/integraciones/aeat-artifacts/2026-12-08/official /app/docs/integraciones/aeat-artifacts/2026-12-08/official
EXPOSE 10000
CMD ["uvicorn", "services.aeat_gateway.app:app", "--host", "0.0.0.0", "--port", "10000", "--limit-concurrency", "4"]
