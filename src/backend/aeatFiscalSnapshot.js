import { hasPruebaMarker } from "./qaRecordMarker.js";

export const AEAT_FISCAL_SNAPSHOT_VERSION = "1.0.0";
const VAT_RATES_BPS = new Set([0, 400, 1000, 2100]);
const REGIME_KEYS = new Set(["01","02","03","04","05","06","07","08","09","10","11","14","15","17","18","19","20","21"]);
const SOURCE_SYSTEMS = Object.freeze({
  TPV_SALE:"TPV_TRANSACTIONS", TPV_REFUND:"TPV_TRANSACTIONS", ECOM_REFUND:"WIX_ECOM_ORDERS",
  ECOM_ORDER:"WIX_ECOM_ORDERS", BOOKING_ADVANCE:"WIX_BOOKINGS",
  BOOKING_SETTLEMENT:"TPV_TRANSACTIONS", FORMAL_CANCELLATION:"TPV_TRANSACTIONS"
});
const EXCLUDED_SOURCE_TYPES = new Set(["INTERNAL_CASH_MOVEMENT","CASH_OPENING","CASH_CHANGE","CASH_WITHDRAWAL","CASH_CLOSE_Z","TPV_CASH_MOVEMENT","QA_SIMULACRO"]);
const OPERATION_LIMITS_CENTS = Object.freeze({HAIRDRESSING:300000,RETAIL_CONSUMER:300000,GENERAL:40000});

function fail(code){throw new TypeError(code);}
function object(v,f){if(!v||typeof v!=="object"||Array.isArray(v))fail("AEAT_SNAPSHOT_OBJECT_REQUIRED:"+f);return v;}
function keys(v,a,f){for(const k of Object.keys(v))if(!a.includes(k))fail("AEAT_SNAPSHOT_FIELD_UNKNOWN:"+f+"."+k);}
function text(v,f,m=200){if(typeof v!=="string"||!v.trim()||v.trim().length>m)fail("AEAT_SNAPSHOT_TEXT_INVALID:"+f);return v.trim();}
function cents(v,f,{allowZero=true}={}){if(!Number.isSafeInteger(v)||v<0||(!allowZero&&v===0))fail("AEAT_SNAPSHOT_CENTS_INVALID:"+f);return v;}
function rate(v,f,allowed=null){if(!Number.isSafeInteger(v)||v<0||v>10000||(allowed&&!allowed.has(v)))fail("AEAT_SNAPSHOT_RATE_INVALID:"+f);return v;}
function amountForRate(baseCents,rateBps){return Number((BigInt(baseCents)*BigInt(rateBps)+5000n)/10000n);}
function date(v,f){const s=text(v,f,10),m=/^(\d{2})-(\d{2})-(\d{4})$/.exec(s);if(!m)fail("AEAT_SNAPSHOT_DATE_INVALID:"+f);const[,d,mo,y]=m,p=new Date(Date.UTC(+y,+mo-1,+d));if(p.getUTCFullYear()!==+y||p.getUTCMonth()!==+mo-1||p.getUTCDate()!==+d)fail("AEAT_SNAPSHOT_DATE_INVALID:"+f);return s;}
function money(v){const sign=v<0?"-":"",n=Math.abs(v);return sign+Math.floor(n/100)+"."+String(n%100).padStart(2,"0");}
function freezeDeep(v){if(v&&typeof v==="object"&&!Object.isFrozen(v)){Object.freeze(v);for(const x of Object.values(v))freezeDeep(x);}return v;}
function flag(v,f){if(typeof v!=="boolean")fail("AEAT_SNAPSHOT_SIF_FLAG_REQUIRED:"+f);return v?"S":"N";}
function normalizeIssuer(v){
 object(v,"issuer");
 keys(v,["source","taxId","legalName","domicilioFiscal"],"issuer");
 if(v.source!=="WIX_SECRETS_MANAGER")fail("AEAT_SNAPSHOT_ISSUER_SOURCE_INVALID");
 const taxId=text(v.taxId,"issuer.taxId",20).toUpperCase();
 if(!/^[A-Z0-9]{9}$/.test(taxId))fail("AEAT_SNAPSHOT_ISSUER_TAX_ID_SHAPE_INVALID");
 return{taxId,legalName:text(v.legalName,"issuer.legalName",120),domicilioFiscal:text(v.domicilioFiscal,"issuer.domicilioFiscal",300)};
}
function isoDate(v,f){const s=text(v,f,10),m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);if(!m)fail("AEAT_SNAPSHOT_SIF_DATE_INVALID");const[,y,mo,d]=m,p=new Date(Date.UTC(+y,+mo-1,+d));if(p.getUTCFullYear()!==+y||p.getUTCMonth()!==+mo-1||p.getUTCDate()!==+d)fail("AEAT_SNAPSHOT_SIF_DATE_INVALID");return s;}
function normalizeSystemInfo(v){
 object(v,"sifConfig");
 keys(v,["source","taxId","legalName","sistemaInformaticoNombre","idSistemaInformatico","verifactuVersion","numeroInstalacion","tipoUsoPosibleSoloVerifactu","tipoUsoPosibleMultiOT","indicadorMultiplesOT","fechaInicioVerifactu"],"sifConfig");
 if(v.source!=="WIX_SECRETS_MANAGER")fail("AEAT_SNAPSHOT_SIF_SOURCE_INVALID");
 const id=text(v.idSistemaInformatico,"sifConfig.idSistemaInformatico",2).toUpperCase();
 if(!/^[A-Z0-9]{2}$/.test(id))fail("AEAT_SNAPSHOT_SIF_ID_INVALID");
 const producerTaxId=text(v.taxId,"sifConfig.taxId",20).toUpperCase();
 if(!/^[A-Z0-9]{9}$/.test(producerTaxId))fail("AEAT_SNAPSHOT_SIF_PRODUCER_TAX_ID_SHAPE_INVALID");
 const fechaInicioVerifactu=isoDate(v.fechaInicioVerifactu,"sifConfig.fechaInicioVerifactu");
 return{producerTaxId,producerLegalName:text(v.legalName,"sifConfig.legalName",120),softwareName:text(v.sistemaInformaticoNombre,"sifConfig.sistemaInformaticoNombre",30),softwareId:id,version:text(v.verifactuVersion,"sifConfig.verifactuVersion",50),installationNumber:text(v.numeroInstalacion,"sifConfig.numeroInstalacion",100),verifactuOnlyUse:flag(v.tipoUsoPosibleSoloVerifactu,"tipoUsoPosibleSoloVerifactu"),multiTaxpayerUse:flag(v.tipoUsoPosibleMultiOT,"tipoUsoPosibleMultiOT"),multipleTaxpayersIndicator:flag(v.indicadorMultiplesOT,"indicadorMultiplesOT"),fechaInicioVerifactu};
}
function normalizeRecipient(v,f="recipient"){if(v==null)return null;object(v,f);keys(v,["taxId","legalName","validated","isBusiness"],f);if(v.validated!==true)fail("AEAT_SNAPSHOT_RECIPIENT_NOT_VALIDATED");const id=text(v.taxId,f+".taxId",20).toUpperCase();if(!/^[A-Z0-9]{9}$/.test(id))fail("AEAT_SNAPSHOT_RECIPIENT_TAX_ID_SHAPE_INVALID");if(v.isBusiness!==undefined&&typeof v.isBusiness!=="boolean")fail("AEAT_SNAPSHOT_RECIPIENT_KIND_INVALID");const out={taxId:id,legalName:text(v.legalName,f+".legalName",120),validated:true};if(v.isBusiness!==undefined)out.isBusiness=v.isBusiness;return out;}
function normalizePaymentReconciliation(v,field="source.paymentReconciliation"){
 if(v===undefined||v===null)return null;
 object(v,field);keys(v,["verified","currency","amountCents","evidenceType","evidenceId","transactionIds"],field);
 if(v.verified!==true)fail("AEAT_SNAPSHOT_PAYMENT_RECONCILIATION_NOT_VERIFIED");
 const currency=text(v.currency,field+".currency",3).toUpperCase();
 if(currency!=="EUR"||!Number.isSafeInteger(v.amountCents))fail("AEAT_SNAPSHOT_PAYMENT_AMOUNT_INVALID");
 const evidenceType=text(v.evidenceType,field+".evidenceType",60);
 const evidenceId=text(v.evidenceId,field+".evidenceId",128);
 if(!Array.isArray(v.transactionIds)||v.transactionIds.length<1||v.transactionIds.length>100)fail("AEAT_SNAPSHOT_PAYMENT_TRANSACTIONS_REQUIRED");
 const transactionIds=v.transactionIds.map((id,i)=>text(id,field+".transactionIds["+i+"]",128));
 if(new Set(transactionIds).size!==transactionIds.length)fail("AEAT_SNAPSHOT_PAYMENT_TRANSACTION_DUPLICATE");
 return {verified:true,currency,amountCents:v.amountCents,evidenceType,evidenceId,transactionIds};
}
function normalizeTax(line,i){object(line.tax,"lines["+i+"].tax");keys(line.tax,["taxCode","regimeKey","classification","exemptCode"],"lines["+i+"].tax");const taxCode=text(line.tax.taxCode,"tax.taxCode",2),regimeKey=text(line.tax.regimeKey,"tax.regimeKey",2);if(!/^(01|02|03|05)$/.test(taxCode)||!REGIME_KEYS.has(regimeKey))fail("AEAT_SNAPSHOT_AEAT_TAX_CODE_INVALID");const classification=line.tax.classification===undefined?null:text(line.tax.classification,"tax.classification",2),exemptCode=line.tax.exemptCode===undefined?null:text(line.tax.exemptCode,"tax.exemptCode",2);if(Boolean(classification)===Boolean(exemptCode))fail("AEAT_SNAPSHOT_TAX_CLASSIFICATION_EXCLUSIVE");if(classification&&!["S1","S2","N1","N2"].includes(classification))fail("AEAT_SNAPSHOT_CLASSIFICATION_INVALID");if(exemptCode&&!/^E[1-8]$/.test(exemptCode))fail("AEAT_SNAPSHOT_EXEMPT_CODE_INVALID");return{taxCode,regimeKey,classification,exemptCode};}
function normalizeLines(lines, sourceType) {
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > 100) {
    fail("AEAT_SNAPSHOT_LINES_INVALID");
  }
  const seen = new Set();
  return lines.map((line, index) => {
    object(line, "lines[" + index + "]");
    keys(line, [
      "lineId", "description", "grossAmountCents", "discountGrossCents",
      "advanceAppliedCents", "taxableBaseCents", "taxQuotaCents",
      "vatRateBps", "tax", "irpfRateBps", "irpfAmountCents",
      "surchargeRateBps", "surchargeAmountCents",
    ], "lines[" + index + "]");
    const lineId = text(line.lineId, "lineId", 128);
    if (seen.has(lineId)) fail("AEAT_SNAPSHOT_LINE_ID_DUPLICATE");
    seen.add(lineId);

    const grossAmountCents = cents(line.grossAmountCents, "grossAmountCents", { allowZero: false });
    const discountGrossCents = cents(line.discountGrossCents ?? 0, "discountGrossCents");
    const advanceAppliedCents = cents(line.advanceAppliedCents ?? 0, "advanceAppliedCents");
    if (discountGrossCents + advanceAppliedCents >= grossAmountCents) {
      fail("AEAT_SNAPSHOT_LINE_NET_NOT_POSITIVE");
    }
    if (sourceType !== "BOOKING_SETTLEMENT" && advanceAppliedCents > 0) {
      fail("AEAT_SNAPSHOT_ADVANCE_ALLOCATION_NOT_ALLOWED");
    }

    const netGrossCents = grossAmountCents - discountGrossCents - advanceAppliedCents;
    const vatRateBps = rate(line.vatRateBps, "vatRateBps", VAT_RATES_BPS);
    const tax = normalizeTax(line, index);
    const taxableBaseCents = cents(line.taxableBaseCents, "taxableBaseCents", { allowZero: false });
    const taxQuotaCents = cents(line.taxQuotaCents, "taxQuotaCents");
    if (taxableBaseCents + taxQuotaCents !== netGrossCents) {
      fail("AEAT_SNAPSHOT_SERVER_TAX_TOTAL_MISMATCH");
    }
    if (Math.abs(taxQuotaCents - amountForRate(taxableBaseCents, vatRateBps)) > 1) {
      fail("AEAT_SNAPSHOT_VAT_RATE_AMOUNT_MISMATCH");
    }
    if (vatRateBps === 0 && !tax.classification && !tax.exemptCode) {
      fail("AEAT_SNAPSHOT_ZERO_RATE_CLASSIFICATION_REQUIRED");
    }
    if (tax.exemptCode && vatRateBps !== 0) {
      fail("AEAT_SNAPSHOT_EXEMPT_OPERATION_RATE_MUST_BE_ZERO");
    }
    if (vatRateBps === 0 && taxQuotaCents !== 0) {
      fail("AEAT_SNAPSHOT_ZERO_RATE_HAS_TAX_QUOTA");
    }

    const irpfRateBps = line.irpfRateBps === undefined ? 0 : rate(line.irpfRateBps, "irpfRateBps");
    const surchargeRateBps = line.surchargeRateBps === undefined ? 0 : rate(line.surchargeRateBps, "surchargeRateBps");
    const irpfAmountCents = line.irpfAmountCents === undefined
      ? 0
      : cents(line.irpfAmountCents, "irpfAmountCents");
    const surchargeAmountCents = line.surchargeAmountCents === undefined
      ? 0
      : cents(line.surchargeAmountCents, "surchargeAmountCents");
    if ((irpfRateBps === 0 && irpfAmountCents !== 0) ||
        (irpfRateBps > 0 && line.irpfAmountCents === undefined)) {
      fail("AEAT_SNAPSHOT_IRPF_RATE_AMOUNT_MISMATCH");
    }
    if ((surchargeRateBps === 0 && surchargeAmountCents !== 0) ||
        (surchargeRateBps > 0 && line.surchargeAmountCents === undefined)) {
      fail("AEAT_SNAPSHOT_SURCHARGE_RATE_AMOUNT_MISMATCH");
    }
    if (irpfAmountCents > taxableBaseCents || surchargeAmountCents > taxableBaseCents) {
      fail("AEAT_SNAPSHOT_WITHHOLDING_OR_SURCHARGE_EXCEEDS_BASE");
    }
    if (Math.abs(irpfAmountCents - amountForRate(taxableBaseCents, irpfRateBps)) > 1) {
      fail("AEAT_SNAPSHOT_IRPF_RATE_AMOUNT_MISMATCH");
    }
    if (Math.abs(surchargeAmountCents - amountForRate(taxableBaseCents, surchargeRateBps)) > 1) {
      fail("AEAT_SNAPSHOT_SURCHARGE_RATE_AMOUNT_MISMATCH");
    }

    return {
      lineId,
      description: text(line.description, "description", 500),
      grossAmountCents,
      discountGrossCents,
      advanceAppliedCents,
      netGrossCents,
      taxableBaseCents,
      taxQuotaCents,
      vatRateBps,
      irpfRateBps,
      irpfAmountCents,
      surchargeRateBps,
      surchargeAmountCents,
      tax,
    };
  });
}
function sum(lines,field){return lines.reduce((t,l)=>t+l[field],0);}
function normalizeOriginal(v){object(v,"originalInvoice");keys(v,["id","number","issueDate","operationDate","type","amountCents","refundedToDateCents","issued","recipient","isSimplified"],"originalInvoice");if(v.issued!==true)fail("AEAT_SNAPSHOT_ORIGINAL_INVOICE_NOT_ISSUED");const type=text(v.type,"originalInvoice.type",2);if(!["F1","F2"].includes(type))fail("AEAT_SNAPSHOT_ORIGINAL_INVOICE_TYPE_INVALID");const recipient=normalizeRecipient(v.recipient,"originalInvoice.recipient");if(type==="F2"&&v.isSimplified!==undefined&&typeof v.isSimplified!=="boolean")fail("AEAT_SNAPSHOT_ORIGINAL_F2_NATURE_INVALID");if(type==="F1"&&v.isSimplified!==undefined&&v.isSimplified!==false)fail("AEAT_SNAPSHOT_ORIGINAL_F1_SIMPLIFIED_FLAG_INVALID");if(type==="F1"&&!recipient)fail("AEAT_SNAPSHOT_ORIGINAL_F1_RECIPIENT_REQUIRED");if(type==="F2"&&recipient)fail("AEAT_SNAPSHOT_ORIGINAL_F2_RECIPIENT_NOT_ALLOWED");return{id:text(v.id,"originalInvoice.id",128),number:text(v.number,"originalInvoice.number",60),issueDate:date(v.issueDate,"originalInvoice.issueDate"),operationDate:v.operationDate==null?null:date(v.operationDate,"originalInvoice.operationDate"),type,isSimplified:type==="F2"?(v.isSimplified??null):false,amountCents:cents(v.amountCents,"originalInvoice.amountCents",{allowZero:false}),refundedToDateCents:cents(v.refundedToDateCents,"originalInvoice.refundedToDateCents"),recipient};}
function excluded(type,id,reason){return freezeDeep({status:"EXCLUDED",snapshotVersion:AEAT_FISCAL_SNAPSHOT_VERSION,sourceType:type,sourceId:id,reason});}
function aggregate(lines,sign){const groups=new Map();for(const l of lines){const key=JSON.stringify([l.tax.taxCode,l.tax.regimeKey,l.tax.classification,l.tax.exemptCode,l.vatRateBps,l.surchargeRateBps]);const row=groups.get(key)||{taxCode:l.tax.taxCode,regimeKey:l.tax.regimeKey,classification:l.tax.classification,exemptCode:l.tax.exemptCode,vatRateBps:l.vatRateBps,taxableBaseCents:0,taxQuotaCents:0,surchargeRateBps:l.surchargeRateBps,surchargeAmountCents:0};row.taxableBaseCents+=l.taxableBaseCents*sign;row.taxQuotaCents+=l.taxQuotaCents*sign;row.surchargeAmountCents+=l.surchargeAmountCents*sign;groups.set(key,row);}return[...groups.values()].sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));}

export function createCanonicalFiscalSnapshot(input={}){
 object(input,"input");keys(input,["source","issuer","sifConfig","invoice","originalInvoice","formalCancellation"],"input");
 const source=object(input.source,"source");keys(source,["type","id","sourceSystem","serverResolved","operationCategory","bookingId","lines","references","paymentReconciliation","rectificationReason"],"source");
 const type=text(source.type,"source.type",40),id=text(source.id,"source.id",128);
 if(source.serverResolved!==true)fail("AEAT_SNAPSHOT_SERVER_SOURCE_REQUIRED");
 if(EXCLUDED_SOURCE_TYPES.has(type)||hasPruebaMarker(source)||hasPruebaMarker({reference:id}))return excluded(type,id,"NON_INVOICE_OPERATION_OR_QA");
 if(!Object.prototype.hasOwnProperty.call(SOURCE_SYSTEMS,type)||source.sourceSystem!==SOURCE_SYSTEMS[type])fail("AEAT_SNAPSHOT_SOURCE_SYSTEM_MISMATCH");
 const issuer=normalizeIssuer(input.issuer),systemInfo=normalizeSystemInfo(input.sifConfig);if(issuer.taxId!==systemInfo.producerTaxId||issuer.legalName!==systemInfo.producerLegalName)fail("AEAT_SNAPSHOT_ISSUER_SIF_IDENTITY_MISMATCH");
 const paymentReconciliation=normalizePaymentReconciliation(source.paymentReconciliation);
 if(type==="FORMAL_CANCELLATION"){if(input.formalCancellation!==true)fail("AEAT_SNAPSHOT_FORMAL_CANCELLATION_REQUIRED");const original=normalizeOriginal(input.originalInvoice);if(paymentReconciliation && paymentReconciliation.amountCents!==0)fail("AEAT_SNAPSHOT_CANCELLATION_PAYMENT_AMOUNT_INVALID");return freezeDeep({status:"READY",snapshotVersion:AEAT_FISCAL_SNAPSHOT_VERSION,source:{type,id,sourceSystem:source.sourceSystem,serverResolved:true,paymentReconciliation},recordType:"RegistroAnulacion",issuer,systemInfo,canceledInvoice:{id:original.id,number:original.number,issueDate:original.issueDate,operationDate:original.operationDate,type:original.type}});}
 if(input.formalCancellation===true)fail("AEAT_SNAPSHOT_CANCELLATION_TYPE_MISMATCH");
 const inv=object(input.invoice,"invoice");keys(inv,["number","issueDate","operationDate","description","fullInvoiceRequested","recipient"],"invoice");if(typeof inv.fullInvoiceRequested!=="boolean")fail("AEAT_SNAPSHOT_FULL_INVOICE_REQUEST_FLAG_REQUIRED");
 const number=text(inv.number,"invoice.number",60),issueDate=date(inv.issueDate,"invoice.issueDate"),operationDate=inv.operationDate==null?null:date(inv.operationDate,"invoice.operationDate"),description=text(inv.description,"invoice.description",500);
 const lines=normalizeLines(source.lines,type);let original=null,invoiceType,rectification=null,sign=1,recipient=null;
 if(type==="TPV_REFUND"||type==="ECOM_REFUND"){original=normalizeOriginal(input.originalInvoice);const refund=sum(lines,"netGrossCents")+sum(lines,"surchargeAmountCents")-sum(lines,"irpfAmountCents");if(original.refundedToDateCents+refund>original.amountCents)fail("AEAT_SNAPSHOT_REFUND_EXCEEDS_ORIGINAL");if(original.type==="F2"&&original.isSimplified===null)fail("AEAT_SNAPSHOT_ORIGINAL_F2_NATURE_REQUIRED");invoiceType=original.type==="F2"&&original.isSimplified?"R5":source.rectificationReason;if(!["R1","R2","R3","R4","R5"].includes(invoiceType)||(invoiceType==="R5"&&(original.type!=="F2"||!original.isSimplified))||(["R1","R2","R3","R4"].includes(invoiceType)&&original.type!=="F1"&&original.type!=="F2"))fail("AEAT_SNAPSHOT_RECTIFICATION_REASON_REQUIRED");rectification={type:"I",originalInvoice:{issuerTaxId:issuer.taxId,invoiceNumber:original.number,issueDate:original.issueDate,type:original.type}};recipient=original.recipient;sign=-1;}
 else{
  if(type==="BOOKING_ADVANCE"||type==="BOOKING_SETTLEMENT")text(source.bookingId,"source.bookingId",128);
  if(type==="BOOKING_SETTLEMENT"){const prior=object(input.originalInvoice,"priorAdvanceInvoice");keys(prior,["id","number","amountCents","issued","type","issueDate","refundedToDateCents","appliedToDateCents","recipient","bookingId"],"priorAdvanceInvoice");if(prior.issued!==true)fail("AEAT_SNAPSHOT_ADVANCE_INVOICE_NOT_ISSUED");if(text(prior.bookingId,"priorAdvanceInvoice.bookingId",128)!==source.bookingId)fail("AEAT_SNAPSHOT_ADVANCE_BOOKING_MISMATCH");const priorAmount=cents(prior.amountCents,"priorAdvanceInvoice.amountCents",{allowZero:false}),priorRefunded=cents(prior.refundedToDateCents,"priorAdvanceInvoice.refundedToDateCents"),priorApplied=cents(prior.appliedToDateCents,"priorAdvanceInvoice.appliedToDateCents");if(!["F1","F2"].includes(prior.type))fail("AEAT_SNAPSHOT_ADVANCE_INVOICE_TYPE_INVALID");const applied=sum(lines,"advanceAppliedCents");if(applied<=0||priorApplied+applied>priorAmount-priorRefunded)fail("AEAT_SNAPSHOT_ADVANCE_APPLICATION_INVALID");original={id:text(prior.id,"priorAdvanceInvoice.id",128),number:text(prior.number,"priorAdvanceInvoice.number",60),amountCents:priorAmount,appliedToDateCents:priorApplied,issueDate:date(prior.issueDate,"priorAdvanceInvoice.issueDate"),type:prior.type};}
  else if(lines.some(l=>l.advanceAppliedCents>0))fail("AEAT_SNAPSHOT_ADVANCE_APPLICATION_NOT_EXPECTED");
  const category=text(source.operationCategory,"source.operationCategory",32);if(!Object.prototype.hasOwnProperty.call(OPERATION_LIMITS_CENTS,category))fail("AEAT_SNAPSHOT_OPERATION_CATEGORY_INVALID");
  const full=inv.fullInvoiceRequested,limit=OPERATION_LIMITS_CENTS[category],amount=sum(lines,"netGrossCents"),requiresF1=full||amount>limit;
  recipient=requiresF1?normalizeRecipient(inv.recipient):null;
  if(full&&!recipient)fail("AEAT_SNAPSHOT_REQUESTED_F1_RECIPIENT_REQUIRED");
  invoiceType=requiresF1?"F1":"F2";if(invoiceType==="F1"&&!recipient)fail("AEAT_SNAPSHOT_F1_RECIPIENT_REQUIRED");
 }
 const totalTax=sum(lines,"taxQuotaCents")*sign,totalBase=sum(lines,"taxableBaseCents")*sign,totalIrpf=sum(lines,"irpfAmountCents")*sign,totalSurcharge=sum(lines,"surchargeAmountCents")*sign,totalGross=sum(lines,"netGrossCents")*sign,totalAmount=(sum(lines,"netGrossCents")+sum(lines,"surchargeAmountCents")-sum(lines,"irpfAmountCents"))*sign;
 const taxBreakdown=aggregate(lines,sign);
 if(paymentReconciliation && paymentReconciliation.amountCents!==((sum(lines,"netGrossCents")+sum(lines,"surchargeAmountCents")-sum(lines,"irpfAmountCents"))*sign))fail("AEAT_SNAPSHOT_PAYMENT_AMOUNT_MISMATCH");return freezeDeep({status:"READY",snapshotVersion:AEAT_FISCAL_SNAPSHOT_VERSION,source:{type,id,sourceSystem:source.sourceSystem,bookingId:source.bookingId||null,serverResolved:true,paymentReconciliation},issuer,systemInfo,invoice:{number,issueDate,operationDate,description,type:invoiceType,totalBaseCents:totalBase,totalTaxCents:totalTax,totalIrpfCents:totalIrpf,totalSurchargeCents:totalSurcharge,totalGrossCents:totalGross,totalAmountCents:totalAmount},recipient,originalInvoice:original,rectification,lines:lines.map(l=>({...l,grossAmountCents:l.grossAmountCents*sign,discountGrossCents:l.discountGrossCents*sign,advanceAppliedCents:l.advanceAppliedCents*sign,netGrossCents:l.netGrossCents*sign,taxableBaseCents:l.taxableBaseCents*sign,taxQuotaCents:l.taxQuotaCents*sign,irpfAmountCents:l.irpfAmountCents*sign,surchargeAmountCents:l.surchargeAmountCents*sign})),taxBreakdown,advanceApplication:type==="BOOKING_SETTLEMENT"?{invoiceId:original.id,invoiceNumber:original.number,appliedCents:sum(lines,"advanceAppliedCents"),appliedToDateCents:original.appliedToDateCents||0,bookingId:source.bookingId}:type==="BOOKING_ADVANCE"?{bookingId:source.bookingId,issuedAdvanceCents:totalGross}:null});
}
export function mapCanonicalFiscalSnapshotToAeat(snapshot){
 object(snapshot,"snapshot");if(snapshot.status!=="READY"||snapshot.snapshotVersion!==AEAT_FISCAL_SNAPSHOT_VERSION)fail("AEAT_SNAPSHOT_NOT_READY");
 if(snapshot.recordType==="RegistroAnulacion")return freezeDeep({recordType:"RegistroAnulacion",issuer:{taxId:snapshot.issuer.taxId,legalName:snapshot.issuer.legalName},canceledInvoice:{number:snapshot.canceledInvoice.number,issueDate:snapshot.canceledInvoice.issueDate},systemInfo:{...snapshot.systemInfo}});
 const breakdown=snapshot.taxBreakdown.map(r=>{const out={taxCode:r.taxCode,regimeKey:r.regimeKey,taxableBase:money(r.taxableBaseCents),taxQuota:money(r.taxQuotaCents)};if(r.classification)out.classification=r.classification;if(r.exemptCode)out.exemptCode=r.exemptCode;if(!r.exemptCode)out.taxRate=String(r.vatRateBps/100);if(r.surchargeRateBps){out.surchargeRate=String(r.surchargeRateBps/100);out.surchargeQuota=money(r.surchargeAmountCents);}return out;});
 const out={recordType:"RegistroAlta",issuer:{taxId:snapshot.issuer.taxId,legalName:snapshot.issuer.legalName},invoice:{number:snapshot.invoice.number,issueDate:snapshot.invoice.issueDate,type:snapshot.invoice.type,description:snapshot.invoice.description,totalTax:money(snapshot.invoice.totalTaxCents),totalAmount:money(snapshot.invoice.totalAmountCents)},systemInfo:{...snapshot.systemInfo},breakdown,withholdings:snapshot.lines.filter(l=>l.irpfRateBps>0).map(l=>({lineId:l.lineId,rateBps:l.irpfRateBps,amountCents:l.irpfAmountCents}))};
 if(snapshot.invoice.operationDate)out.invoice.operationDate=snapshot.invoice.operationDate;if(snapshot.recipient)out.recipient={taxId:snapshot.recipient.taxId,legalName:snapshot.recipient.legalName};if(snapshot.rectification)out.rectification=snapshot.rectification;return freezeDeep(out);
}
