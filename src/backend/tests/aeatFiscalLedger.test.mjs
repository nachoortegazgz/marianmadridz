import test from "node:test";import assert from "node:assert/strict";import {wixDataMock} from "./loader.mjs";import {appendAeatFiscalRecord,appendAeatFiscalRecordFromBuilder,reconcileMissingAeatOutboxEntries,verifyAeatFiscalChain} from "../aeatFiscalLedger.js";
const fields=(prev,first,n)=>({issuerTaxId:"B12345678",invoiceNumber:n,issueDate:"11-12-2026",invoiceType:"F2",totalTax:"21.00",totalAmount:"121.00",previousHash:prev,isFirstRecord:first,generatedAt:"2026-12-11T05:00:00+01:00"});
function input(n){return{environment:"TEST_EXTERNAL",recordType:"ALTA",transactionId:"TX-"+n,numSerie:n,ledgerRecordId:"LEDGER-"+n,snapshot:{invoiceNumber:n,totalAmountMinor:12100,lines:[{baseMinor:10000,taxMinor:2100}]},aeatHashFields:fields("",true,n),payloadXml:"<RegistroAlta><NumSerieFactura>"+n+"</NumSerieFactura></RegistroAlta>",traceId:"trace-"+n};}
test("AEAT-LEDGER-01 idempotently appends ledger and PENDING outbox",async()=>{wixDataMock._reset();const a=await appendAeatFiscalRecord(input("F2-001")),b=await appendAeatFiscalRecord(input("F2-001"));assert.equal(a.ok,true);assert.equal(b.ok,true);assert.equal(wixDataMock._store.get("AeatFiscalLedger").length,1);assert.equal(wixDataMock._store.get("AeatFiscalOutbox").length,1);assert.equal(wixDataMock._store.get("AeatFiscalOutbox")[0].deliveryStatus,"PENDING");});
test("AEAT-LEDGER-02 returns explicit partial result if outbox insert fails after ledger insert",async()=>{wixDataMock._reset();wixDataMock._insertErrors.set("AeatFiscalOutbox",Object.assign(new Error("offline"),{code:"CMS_OUTBOX_OFFLINE"}));const r=await appendAeatFiscalRecord(input("F2-002"));assert.deepEqual({ok:r.ok,partial:r.partial,ledgerPersisted:r.ledgerPersisted,outboxPersisted:r.outboxPersisted,code:r.code,ledgerRecordId:r.ledgerRecordId},{ok:false,partial:true,ledgerPersisted:true,outboxPersisted:false,code:"AEAT_OUTBOX_ENQUEUE_PENDING",ledgerRecordId:"LEDGER-F2-002"});assert.equal(wixDataMock._store.get("AeatFiscalLedger").length,1);assert.equal(wixDataMock._store.has("AeatFiscalOutbox"),false);wixDataMock._insertErrors.clear();});
test("AEAT-LEDGER-03 reconciliation repairs outbox once without duplicating ledger",async()=>{wixDataMock._reset();wixDataMock._insertErrors.set("AeatFiscalOutbox",Object.assign(new Error("offline"),{code:"CMS_OUTBOX_OFFLINE"}));await appendAeatFiscalRecord(input("F2-003"));wixDataMock._insertErrors.clear();const a=await reconcileMissingAeatOutboxEntries({traceId:"reconcile-a"}),b=await reconcileMissingAeatOutboxEntries({traceId:"reconcile-b"});assert.equal(a.enqueued,1);assert.equal(b.alreadyPresent,1);assert.equal(wixDataMock._store.get("AeatFiscalLedger").length,1);assert.equal(wixDataMock._store.get("AeatFiscalOutbox").length,1);});
test("AEAT-LEDGER-04 verifies bidirectional chain and detects tampering and sequence gaps",async()=>{wixDataMock._reset();const a=await appendAeatFiscalRecord(input("F2-004")),i=input("F2-005");i.aeatHashFields=fields(a.ledgerRecord.recordHash,false,"F2-005");const b=await appendAeatFiscalRecord(i);assert.deepEqual(verifyAeatFiscalChain([b.ledgerRecord,a.ledgerRecord]),{valid:true,direction:"BIDIRECTIONAL",count:2,headHash:b.ledgerRecord.recordHash});assert.equal(verifyAeatFiscalChain([a.ledgerRecord,{...b.ledgerRecord,payloadXml:b.ledgerRecord.payloadXml+"x"}]).code,"PAYLOAD_HASH_MISMATCH");assert.equal(verifyAeatFiscalChain([a.ledgerRecord,{...b.ledgerRecord,sequenceNumber:3}]).code,"SEQUENCE_INVALID");});

test("AEAT-LEDGER-05 builder assigns sequence, TEST numSerie and previous hash atomically under AEAT lock",async()=>{
 wixDataMock._reset();
 const seen=[];
 const build=(id)=>async context=>{
  seen.push(context);
  return{recordType:"ALTA",ledgerRecordId:"BUILDER-"+id,snapshot:{invoiceNumber:context.numSerie,totalAmountMinor:12100},aeatHashFields:fields(context.previousRecordHash,context.isFirstRecord,context.numSerie),payloadXml:"<RegistroAlta><NumSerieFactura>"+context.numSerie+"</NumSerieFactura></RegistroAlta>"};
 };
 const first=await appendAeatFiscalRecordFromBuilder({transactionId:"TX-BUILDER-1",recordType:"ALTA",seriesYear:2026,traceId:"builder-1",buildRecord:build("1")});
 assert.equal(first.ok,true);
 assert.equal(first.ledgerRecord.sequenceNumber,1);
 assert.equal(first.ledgerRecord.numSerie,"TEST-2026-00001");
 assert.equal(first.ledgerRecord.previousRecordHash,"");
 assert.equal(seen[0].sequenceNumber,1);
 assert.equal(seen[0].previousRecordHash,"");
 const second=await appendAeatFiscalRecordFromBuilder({transactionId:"TX-BUILDER-2",recordType:"ALTA",seriesYear:2026,traceId:"builder-2",buildRecord:build("2")});
 assert.equal(second.ok,true);
 assert.equal(second.ledgerRecord.sequenceNumber,2);
 assert.equal(second.ledgerRecord.numSerie,"TEST-2026-00002");
 assert.equal(second.ledgerRecord.previousRecordHash,first.ledgerRecord.recordHash);
 assert.equal(seen[1].previousRecordHash,first.ledgerRecord.recordHash);
 assert.deepEqual(seen[1].previousRecord,{
  issuerTaxId:"B12345678",
  invoiceNumber:"TEST-2026-00001",
  issueDate:"11-12-2026",
  hash:first.ledgerRecord.recordHash,
 });
 let called=false;
 const replay=await appendAeatFiscalRecordFromBuilder({transactionId:"TX-BUILDER-2",recordType:"ALTA",seriesYear:2026,traceId:"builder-replay",buildRecord:async()=>{called=true;throw new Error("MUST_NOT_BUILD");}});
 assert.equal(replay.ok,true);
 assert.equal(replay.idempotent,true);
 assert.equal(called,false);
 assert.equal(wixDataMock._store.get("AeatFiscalLedger").length,2);
 assert.equal(wixDataMock._store.get("AeatFiscalOutbox").length,2);
});
