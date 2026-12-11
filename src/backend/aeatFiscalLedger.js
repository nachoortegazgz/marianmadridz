import {createHash} from "node:crypto";
import {CONSISTENCY,getItem,insertItem,queryItems} from "backend/dataAccess";
import {acquireAeatFiscalLedgerLock,assertAeatFiscalLedgerLock,allocateAeatFiscalSequence,releaseAeatFiscalLedgerLock} from "backend/fiscalLedgerLock";
import {computeAeatAltaHash,computeAeatAnulacionHash} from "backend/aeatHash";
const LEDGER="AeatFiscalLedger",OUTBOX="AeatFiscalOutbox",HASH=/^[A-F0-9]{64}$/;
function failure(code,traceId,details={}){return{ok:false,code,traceId,...details};}
function raise(code,traceId,details={}){const e=new Error(code);e.code=code;e.traceId=traceId;e.details=details;throw e;}
function canonical(v){if(v instanceof Date)return v.toISOString();if(Array.isArray(v))return v.map(canonical);if(v&&typeof v==="object")return Object.keys(v).sort().reduce((o,k)=>(o[k]=canonical(v[k]),o),{});return v;}
function sha(v){return createHash("sha256").update(v,"utf8").digest("hex").toUpperCase();}
function snapshotHash(v){return sha(JSON.stringify(canonical(v)));}
function hashRecord(type,fields){if(type==="ALTA")return computeAeatAltaHash(fields);if(type==="ANULACION")return computeAeatAnulacionHash(fields);throw new TypeError("AEAT_FISCAL_RECORD_TYPE_INVALID");}
function validate(i,t){if(!i||typeof i!=="object"||Array.isArray(i)||i.environment!=="TEST_EXTERNAL"||!["ALTA","ANULACION"].includes(i.recordType)||![i.transactionId,i.numSerie,i.ledgerRecordId].every(v=>typeof v==="string"&&v.trim())||!i.snapshot||typeof i.snapshot!=="object"||Array.isArray(i.snapshot)||!i.aeatHashFields||typeof i.aeatHashFields!=="object"||Array.isArray(i.aeatHashFields)||typeof i.payloadXml!=="string"||!i.payloadXml.trim())raise("AEAT_FISCAL_LEDGER_INPUT_INVALID",t);if(!i.aeatHashFields.generatedAt||Number.isNaN(new Date(i.aeatHashFields.generatedAt).getTime()))raise("AEAT_FISCAL_LEDGER_GENERATED_AT_INVALID",t);}
async function findLedger(tx,serie){const r=await queryItems({dataCollectionId:LEDGER,filter:{$and:[{transactionId:{$eq:tx}},{numSerie:{$eq:serie}}]},limit:2,consistency:CONSISTENCY.STRONG});if(r.items.length>1)raise("AEAT_FISCAL_LEDGER_DUPLICATE_TRANSACTION",null);return r.items[0]||null;}
async function findLedgerByTransaction(tx,t){const r=await queryItems({dataCollectionId:LEDGER,filter:{transactionId:{$eq:tx}},limit:2,consistency:CONSISTENCY.STRONG});if(r.items.length>1)raise("AEAT_FISCAL_LEDGER_DUPLICATE_TRANSACTION",t);return r.items[0]||null;}
async function findPreviousRecord(sequenceNumber,expectedHash,t){
 if(sequenceNumber===1)return null;
 const r=await queryItems({dataCollectionId:LEDGER,filter:{sequenceNumber:{$eq:sequenceNumber-1}},limit:2,consistency:CONSISTENCY.STRONG});
 if(r.items.length!==1)raise("AEAT_FISCAL_PREVIOUS_RECORD_NOT_FOUND",t,{sequenceNumber:sequenceNumber-1});
 const prior=r.items[0],fields=prior.aeatHashFields||{};
 if(prior.recordHash!==expectedHash||!fields.issuerTaxId||!fields.invoiceNumber||!fields.issueDate)
  raise("AEAT_FISCAL_PREVIOUS_RECORD_METADATA_INVALID",t,{sequenceNumber:sequenceNumber-1});
 return{issuerTaxId:fields.issuerTaxId,invoiceNumber:fields.invoiceNumber,issueDate:fields.issueDate,hash:prior.recordHash};
}
function ledgerRow(i,seq,t){const at=new Date(i.aeatHashFields.generatedAt),fields={...i.aeatHashFields,previousHash:seq.previousRecordHash,isFirstRecord:seq.sequenceNumber===1,generatedAt:at.toISOString()},snapshot=canonical(i.snapshot);return{_id:"AEAT_LEDGER_"+sha(i.transactionId+"|"+i.numSerie).slice(0,40),sequenceNumber:seq.sequenceNumber,transactionId:i.transactionId,numSerie:i.numSerie,ledgerRecordId:i.ledgerRecordId,environment:"TEST_EXTERNAL",recordType:i.recordType,previousRecordHash:seq.previousRecordHash,recordHash:hashRecord(i.recordType,fields),snapshotHash:snapshotHash(snapshot),payloadHash:sha(i.payloadXml),snapshot,aeatHashFields:canonical(fields),payloadXml:i.payloadXml,generatedAt:at,traceId:t,createdAt:new Date()};}

function outboxId(r){return"AEAT_OUTBOX_"+sha(r.ledgerRecordId+"|"+r.transactionId).slice(0,40);}
async function findOutbox(r){const byId=await getItem(OUTBOX,outboxId(r),CONSISTENCY.STRONG);if(byId)return byId;const q=await queryItems({dataCollectionId:OUTBOX,filter:{$and:[{transactionId:{$eq:r.transactionId}},{numSerie:{$eq:r.numSerie}}]},limit:2,consistency:CONSISTENCY.STRONG});if(q.items.length>1)raise("AEAT_FISCAL_OUTBOX_DUPLICATE_TRANSACTION",r.traceId);return q.items[0]||null;}
function assertOutboxMatch(o,r,t){for(const k of ["ledgerRecordId","transactionId","numSerie","payloadHash","environment"])if(o[k]!==r[k])raise("AEAT_FISCAL_OUTBOX_IDEMPOTENCY_CONFLICT",t,{outboxId:o._id,field:k});}
async function ensureOutboxLocked(r,t){const old=await findOutbox(r);if(old){assertOutboxMatch(old,r,t);return{persisted:true,created:false,record:old};}const row={_id:outboxId(r),transactionId:r.transactionId,numSerie:r.numSerie,ledgerRecordId:r.ledgerRecordId,payloadHash:r.payloadHash,environment:"TEST_EXTERNAL",deliveryStatus:"PENDING",deliveryAttempts:0,retryCount:0,consultationStatus:"NOT_REQUESTED",createdAt:new Date(),traceId:t};try{const saved=await insertItem(OUTBOX,row);return{persisted:true,created:true,record:saved||row};}catch(e){const raced=await findOutbox(r);if(raced){assertOutboxMatch(raced,r,t);return{persisted:true,created:false,record:raced};}return{persisted:false,created:false,errorCode:e?.code||"AEAT_OUTBOX_INSERT_FAILED"};}}
export async function ensureAeatOutboxForLedgerRecord(r,options={}){const t=String(options.traceId||r?.traceId||"aeat-outbox-reconcile");if(!r||r.environment!=="TEST_EXTERNAL"||!r.transactionId||!r.numSerie||!r.ledgerRecordId||!HASH.test(String(r.payloadHash||"")))return failure("AEAT_FISCAL_LEDGER_RECORD_INVALID",t,{ledgerRecordId:r?.ledgerRecordId||null});let lock;try{lock=await acquireAeatFiscalLedgerLock(t,{waitMs:options.lockWaitMs??10000});await assertAeatFiscalLedgerLock(lock);const x=await ensureOutboxLocked(r,t);if(!x.persisted)return failure("AEAT_OUTBOX_ENQUEUE_PENDING",t,{partial:true,ledgerPersisted:true,outboxPersisted:false,ledgerRecordId:r.ledgerRecordId});return{ok:true,created:x.created,ledgerRecordId:r.ledgerRecordId,outboxRecord:x.record,traceId:t};}finally{if(lock)await releaseAeatFiscalLedgerLock(lock);}}

/**
 * Atomic builder entry point. The callback receives the sequence, TEST series
 * number and previous hash only after transaction idempotency has been checked
 * and AEAT_LEDGER_LOCK has been acquired. It must return snapshot, XML and hash
 * fields; those values are persisted before the lock is released.
 */
export async function appendAeatFiscalRecordFromBuilder(input={}) {
 const t=String(input.traceId||"aeat-builder-"+sha(String(input.transactionId||"missing")).slice(0,16));
 const transactionId=String(input.transactionId||"").trim();
 if(!transactionId||typeof input.buildRecord!=="function")raise("AEAT_FISCAL_LEDGER_BUILDER_INPUT_INVALID",t);
 const lock=await acquireAeatFiscalLedgerLock(t,{waitMs:input.lockWaitMs??10000});
 let record=null,primary=null,result=null;
 try {
  await assertAeatFiscalLedgerLock(lock);
  record=await findLedgerByTransaction(transactionId,t);
  if(record) {
   const out=await ensureOutboxLocked(record,t);
   result=!out.persisted?failure("AEAT_OUTBOX_ENQUEUE_PENDING",t,{partial:true,ledgerPersisted:true,outboxPersisted:false,ledgerRecordId:record.ledgerRecordId}):{ok:true,created:false,idempotent:true,partial:false,ledgerPersisted:true,outboxPersisted:true,ledgerRecord:record,outboxRecord:out.record,traceId:t};
  } else {
   const seq=await allocateAeatFiscalSequence(lock);
   const year=Number(input.seriesYear??new Date().getFullYear());
   if(!Number.isInteger(year)||year<2000||year>9999)raise("AEAT_FISCAL_SERIES_YEAR_INVALID",t);
   const numSerie="TEST-"+String(year)+"-"+String(seq.sequenceNumber).padStart(5,"0");
   const previousRecord=await findPreviousRecord(seq.sequenceNumber,seq.previousRecordHash,t);
   const built=await input.buildRecord({sequenceNumber:seq.sequenceNumber,numSerie,previousRecordHash:seq.previousRecordHash,previousRecord,isFirstRecord:seq.sequenceNumber===1,traceId:t});
   if(!built||typeof built!=="object"||Array.isArray(built))raise("AEAT_FISCAL_LEDGER_BUILDER_RESULT_INVALID",t);
   const prepared={...built,environment:"TEST_EXTERNAL",transactionId,numSerie,recordType:input.recordType||built.recordType,ledgerRecordId:String(built.ledgerRecordId||("AEAT_LEDGER_"+sha(transactionId+"|"+numSerie).slice(0,40))),traceId:t,aeatHashFields:{...(built.aeatHashFields||{}),previousHash:seq.previousRecordHash,isFirstRecord:seq.sequenceNumber===1}};
   validate(prepared,t);
   const candidate=ledgerRow(prepared,seq,t);
   await assertAeatFiscalLedgerLock(lock);
   try { record=await insertItem(LEDGER,candidate); }
   catch(e) {
    const raced=await findLedgerByTransaction(transactionId,t);
    if(raced&&raced.numSerie===numSerie&&raced.payloadHash===candidate.payloadHash&&raced.snapshotHash===candidate.snapshotHash&&raced.ledgerRecordId===candidate.ledgerRecordId)record=raced;
    else raise("AEAT_FISCAL_LEDGER_INSERT_FAILED",t,{causeCode:e?.code||"UNKNOWN"});
   }
   const out=await ensureOutboxLocked(record,t);
   result=!out.persisted?failure("AEAT_OUTBOX_ENQUEUE_PENDING",t,{partial:true,ledgerPersisted:true,outboxPersisted:false,ledgerRecordId:record.ledgerRecordId}):{ok:true,created:true,idempotent:false,partial:false,ledgerPersisted:true,outboxPersisted:true,ledgerRecord:record,outboxRecord:out.record,traceId:t};
  }
 } catch(e) { primary=e; }
 try { await releaseAeatFiscalLedgerLock(lock); }
 catch(e) { if(!primary){primary=new Error("AEAT_LEDGER_LOCK_RELEASE_FAILED");primary.code=primary.message;primary.traceId=t;primary.details={ledgerPersisted:Boolean(record),outboxPersisted:Boolean(result?.outboxPersisted),causeCode:e?.code||"UNKNOWN"};} }
 if(primary)throw primary;
 return result;
}
export async function appendAeatFiscalRecord(i){const t=String(i?.traceId||"aeat-"+sha(String(i?.transactionId||"missing")).slice(0,16));validate(i,t);const lock=await acquireAeatFiscalLedgerLock(t,{waitMs:i.lockWaitMs??10000});let record=null,primary=null,result=null;try{await assertAeatFiscalLedgerLock(lock);record=await findLedger(i.transactionId,i.numSerie);if(!record){const seq=await allocateAeatFiscalSequence(lock),at=new Date(i.aeatHashFields.generatedAt),fields={...i.aeatHashFields,previousHash:seq.previousRecordHash,isFirstRecord:seq.sequenceNumber===1,generatedAt:at.toISOString()},snapshot=canonical(i.snapshot);record={_id:"AEAT_LEDGER_"+sha(i.transactionId+"|"+i.numSerie).slice(0,40),sequenceNumber:seq.sequenceNumber,transactionId:i.transactionId,numSerie:i.numSerie,ledgerRecordId:i.ledgerRecordId,environment:"TEST_EXTERNAL",recordType:i.recordType,previousRecordHash:seq.previousRecordHash,recordHash:hashRecord(i.recordType,fields),snapshotHash:snapshotHash(snapshot),payloadHash:sha(i.payloadXml),snapshot,aeatHashFields:canonical(fields),payloadXml:i.payloadXml,generatedAt:at,traceId:t,createdAt:new Date()};try{await assertAeatFiscalLedgerLock(lock);record=await insertItem(LEDGER,record);}catch(e){const raced=await findLedger(i.transactionId,i.numSerie);if(raced&&raced.payloadHash===sha(i.payloadXml)&&raced.snapshotHash===snapshotHash(i.snapshot)&&raced.ledgerRecordId===i.ledgerRecordId)record=raced;else raise("AEAT_FISCAL_LEDGER_INSERT_FAILED",t,{causeCode:e?.code||"UNKNOWN"});}}else if(record.payloadHash!==sha(i.payloadXml)||record.snapshotHash!==snapshotHash(i.snapshot)||record.ledgerRecordId!==i.ledgerRecordId||record.recordType!==i.recordType)raise("AEAT_FISCAL_LEDGER_IDEMPOTENCY_CONFLICT",t,{ledgerRecordId:record.ledgerRecordId});const out=await ensureOutboxLocked(record,t);result=!out.persisted?failure("AEAT_OUTBOX_ENQUEUE_PENDING",t,{partial:true,ledgerPersisted:true,outboxPersisted:false,ledgerRecordId:record.ledgerRecordId}):{ok:true,partial:false,ledgerPersisted:true,outboxPersisted:true,ledgerRecord:record,outboxRecord:out.record,traceId:t};}catch(e){primary=e;}try{await releaseAeatFiscalLedgerLock(lock);}catch(e){if(!primary){primary=new Error("AEAT_LEDGER_LOCK_RELEASE_FAILED");primary.code=primary.message;primary.traceId=t;primary.details={ledgerPersisted:Boolean(record),outboxPersisted:Boolean(result?.outboxPersisted),causeCode:e?.code||"UNKNOWN"};}}if(primary)throw primary;return result;}
function verifyOne(r,prev,n){if(Number(r.sequenceNumber)!==n)return"SEQUENCE_INVALID";if(String(r.previousRecordHash||"")!==prev)return"PREVIOUS_HASH_MISMATCH";if(String(r.aeatHashFields?.previousHash||"")!==prev)return"AEAT_HASH_PREVIOUS_MISMATCH";if(Boolean(r.aeatHashFields?.isFirstRecord)!==(n===1))return"AEAT_HASH_FIRST_RECORD_FLAG_INVALID";if(!HASH.test(String(r.recordHash||""))||!HASH.test(String(r.snapshotHash||""))||!HASH.test(String(r.payloadHash||"")))return"HASH_FORMAT_INVALID";if(snapshotHash(r.snapshot)!==r.snapshotHash)return"SNAPSHOT_HASH_MISMATCH";if(sha(r.payloadXml)!==r.payloadHash)return"PAYLOAD_HASH_MISMATCH";try{if(hashRecord(r.recordType,r.aeatHashFields)!==r.recordHash)return"RECORD_HASH_MISMATCH";}catch{return"RECORD_HASH_RECOMPUTE_FAILED";}return null;}
export function verifyAeatFiscalChain(rows){if(!Array.isArray(rows))throw new TypeError("AEAT_FISCAL_CHAIN_RECORDS_REQUIRED");const a=[...rows].sort((x,y)=>Number(x.sequenceNumber)-Number(y.sequenceNumber));let prev="";for(let i=0;i<a.length;i++){const code=verifyOne(a[i],prev,i+1);if(code)return{valid:false,direction:"FORWARD",index:i,sequenceNumber:a[i]?.sequenceNumber??null,code};prev=a[i].recordHash;}for(let i=a.length-1;i>=0;i--){const expected=i===0?"":a[i-1].recordHash;if(Number(a[i].sequenceNumber)!==i+1||String(a[i].previousRecordHash||"")!==expected)return{valid:false,direction:"BACKWARD",index:i,code:"BACKWARD_LINK_MISMATCH"};if(i<a.length-1&&String(a[i+1].previousRecordHash||"")!==String(a[i].recordHash||""))return{valid:false,direction:"BACKWARD",index:i,code:"NEXT_RECORD_LINK_MISMATCH"};}return{valid:true,direction:"BIDIRECTIONAL",count:a.length,headHash:a.length?a[a.length-1].recordHash:""};}
export async function verifyAeatFiscalLedger(){const rows=[];let p=await queryItems({dataCollectionId:LEDGER,sort:[{fieldName:"sequenceNumber",order:"ASC"}],limit:100,consistency:CONSISTENCY.STRONG});rows.push(...p.items);while(p.hasNext){p=await p.next();rows.push(...p.items);}return verifyAeatFiscalChain(rows);}
export async function reconcileMissingAeatOutboxEntries(options={}){const t=String(options.traceId||"aeat-outbox-reconcile"),lock=await acquireAeatFiscalLedgerLock(t,{waitMs:options.lockWaitMs??10000}),summary={ok:true,scanned:0,enqueued:0,alreadyPresent:0,failed:[],traceId:t};try{await assertAeatFiscalLedgerLock(lock);let p=await queryItems({dataCollectionId:LEDGER,sort:[{fieldName:"sequenceNumber",order:"ASC"}],limit:100,consistency:CONSISTENCY.STRONG});while(true){for(const r of p.items){summary.scanned++;try{const x=await ensureOutboxLocked(r,t);if(!x.persisted){summary.ok=false;summary.failed.push({ledgerRecordId:r.ledgerRecordId,code:"AEAT_OUTBOX_ENQUEUE_PENDING"});}else if(x.created)summary.enqueued++;else summary.alreadyPresent++;}catch(e){summary.ok=false;summary.failed.push({ledgerRecordId:r.ledgerRecordId,code:e?.code||"AEAT_OUTBOX_RECONCILE_FAILED"});}}if(!p.hasNext)break;p=await p.next();}}finally{await releaseAeatFiscalLedgerLock(lock);}return summary;}
