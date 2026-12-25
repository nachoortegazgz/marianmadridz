import test from "node:test";
import assert from "node:assert/strict";
import { createCanonicalFiscalSnapshot, mapCanonicalFiscalSnapshotToAeat } from "../aeatFiscalSnapshot.js";
const issuer={source:"WIX_SECRETS_MANAGER",taxId:"B00000001",legalName:"PRUEBA EMISOR",domicilioFiscal:"Zaragoza, España"};
const sifConfig={source:"WIX_SECRETS_MANAGER",taxId:"B00000001",legalName:"PRUEBA EMISOR",sistemaInformaticoNombre:"MM SIF",idSistemaInformatico:"MM",verifactuVersion:"1.0.0",numeroInstalacion:"0001",tipoUsoPosibleSoloVerifactu:false,tipoUsoPosibleMultiOT:false,indicadorMultiplesOT:false,fechaInicioVerifactu:"2027-01-01"};
const invoice={number:"SERIE-0001",issueDate:"11-12-2026",operationDate:"10-12-2026",description:"Servicio peluquería",fullInvoiceRequested:false};
const tax={taxCode:"01",regimeKey:"01",classification:"S1"};
const line=(overrides={})=>{
 const row={lineId:"L1",description:"Servicio",grossAmountCents:6500,discountGrossCents:0,advanceAppliedCents:0,vatRateBps:2100,tax,...overrides};
 const net=row.grossAmountCents-(row.discountGrossCents||0)-(row.advanceAppliedCents||0);
 const base=row.taxableBaseCents??Math.round(net*10000/(10000+row.vatRateBps));
 return {...row,taxableBaseCents:base,taxQuotaCents:row.taxQuotaCents??net-base,
  irpfAmountCents:row.irpfAmountCents??(row.irpfRateBps?Math.round(base*row.irpfRateBps/10000):0),
  surchargeAmountCents:row.surchargeAmountCents??(row.surchargeRateBps?Math.round(base*row.surchargeRateBps/10000):0)};
};
const source=(overrides={})=>({type:"TPV_SALE",id:"T-1",sourceSystem:"TPV_TRANSACTIONS",serverResolved:true,operationCategory:"HAIRDRESSING",lines:[line()],...overrides});
const make=(src=source(),inv=invoice,extra={})=>createCanonicalFiscalSnapshot({source:src,issuer,sifConfig,invoice:inv,...extra});
const recipient={taxId:"C00000001",legalName:"CLIENTE SL",validated:true,isBusiness:true};
test("FISCAL-SNAPSHOT-01 salon 3,000 EUR threshold produces F2",()=>{assert.equal(make(source({lines:[line({grossAmountCents:300000})]})).invoice.type,"F2");});
test("FISCAL-SNAPSHOT-02 over threshold requires F1 recipient",()=>{assert.throws(()=>make(source({lines:[line({grossAmountCents:300001})]})),/F1_RECIPIENT_REQUIRED/);assert.equal(make(source({lines:[line({grossAmountCents:300001})]}),{...invoice,fullInvoiceRequested:true,recipient}).invoice.type,"F1");});
test("FISCAL-SNAPSHOT-03 general threshold is 400 EUR",()=>{assert.equal(make(source({operationCategory:"GENERAL",lines:[line({grossAmountCents:40000})]})).invoice.type,"F2");assert.throws(()=>make(source({operationCategory:"GENERAL",lines:[line({grossAmountCents:40001})]})),/F1_RECIPIENT_REQUIRED/);});
test("FISCAL-SNAPSHOT-04 full invoice request requires validated recipient",()=>{assert.throws(()=>make(source(),{...invoice,fullInvoiceRequested:true}),/REQUESTED_F1_RECIPIENT_REQUIRED/);assert.equal(make(source(),{...invoice,fullInvoiceRequested:true,recipient}).invoice.type,"F1");});
test("FISCAL-SNAPSHOT-05 discounts are applied before VAT across 21/10/4/0 rates",()=>{const s=make(source({lines:[line({lineId:"21",grossAmountCents:12100,discountGrossCents:1210}),line({lineId:"10",grossAmountCents:11000,discountGrossCents:1100,vatRateBps:1000}),line({lineId:"4",grossAmountCents:10400,discountGrossCents:1040,vatRateBps:400}),line({lineId:"0",grossAmountCents:10000,vatRateBps:0})]}));assert.deepEqual(s.lines.map(x=>x.taxableBaseCents),[9000,9000,9000,10000]);assert.deepEqual(s.lines.map(x=>x.taxQuotaCents),[1890,900,360,0]);});
test("FISCAL-SNAPSHOT-06 IRPF and surcharge are zero unless explicitly configured",()=>{assert.equal(make().invoice.totalIrpfCents,0);assert.equal(make(source({lines:[line({irpfRateBps:1500,surchargeRateBps:500})]})).invoice.totalIrpfCents,806);});
test("FISCAL-SNAPSHOT-07 20 EUR advance and 45 EUR settlement are separate and linked",()=>{const adv=make(source({type:"BOOKING_ADVANCE",sourceSystem:"WIX_BOOKINGS",bookingId:"BKG-1",lines:[line({grossAmountCents:2000})]}));assert.equal(adv.advanceApplication.issuedAdvanceCents,2000);const settle=make(source({type:"BOOKING_SETTLEMENT",bookingId:"BKG-1",lines:[line({grossAmountCents:6500,advanceAppliedCents:2000})]}),invoice,{originalInvoice:{id:"ADV-1",number:"ADV-0001",amountCents:2000,issued:true,type:"F2",issueDate:"10-12-2026",refundedToDateCents:0,appliedToDateCents:0,recipient:null,bookingId:"BKG-1"}});assert.equal(settle.invoice.totalGrossCents,4500);assert.equal(settle.invoice.totalAmountCents,4500);assert.equal(settle.advanceApplication.appliedCents,2000);});
test("FISCAL-SNAPSHOT-08 unissued advance cannot be applied",()=>{assert.throws(()=>make(source({type:"BOOKING_SETTLEMENT",bookingId:"BKG-1",lines:[line({advanceAppliedCents:2000})]}),invoice,{originalInvoice:{issued:false}}),/ADVANCE_INVOICE_NOT_ISSUED/);});
test("FISCAL-SNAPSHOT-09 F2 refund maps to R5 by differences",()=>{const s=make(source({type:"TPV_REFUND",lines:[line({grossAmountCents:2000})]}),invoice,{originalInvoice:{id:"F2-1",number:"F2-0001",issueDate:"09-12-2026",type:"F2",isSimplified:true,amountCents:6500,refundedToDateCents:0,issued:true,recipient:null}});assert.equal(s.invoice.type,"R5");assert.equal(s.invoice.totalAmountCents,-2000);assert.equal(s.rectification.type,"I");assert.equal(mapCanonicalFiscalSnapshotToAeat(s).invoice.type,"R5");});
test("FISCAL-SNAPSHOT-10 F1 refund maps to its explicit legal rectification reason and preserves recipient",()=>{const s=make(source({type:"TPV_REFUND",rectificationReason:"R1",lines:[line({grossAmountCents:2000})]}),invoice,{originalInvoice:{id:"F1-1",number:"F1-0001",issueDate:"09-12-2026",type:"F1",amountCents:6500,refundedToDateCents:0,issued:true,recipient}});assert.equal(s.invoice.type,"R1");assert.equal(s.recipient.taxId,recipient.taxId);});
test("FISCAL-SNAPSHOT-11 formal cancellation preserves original operation date for ConsultaLR",()=>{const s=make(source({type:"FORMAL_CANCELLATION",lines:undefined}),invoice,{formalCancellation:true,originalInvoice:{id:"F2-1",number:"F2-0001",issueDate:"09-12-2026",operationDate:"08-12-2026",type:"F2",isSimplified:true,amountCents:6500,refundedToDateCents:0,issued:true,recipient:null}});assert.equal(s.recordType,"RegistroAnulacion");assert.equal(s.canceledInvoice.operationDate,"08-12-2026");assert.equal(mapCanonicalFiscalSnapshotToAeat(s).recordType,"RegistroAnulacion");});
test("FISCAL-SNAPSHOT-12 cash and QA operations are excluded",()=>{for(const type of ["CASH_OPENING","CASH_CHANGE","CASH_WITHDRAWAL","CASH_CLOSE_Z","QA_SIMULACRO"])assert.equal(make(source({type})).status,"EXCLUDED");assert.equal(make(source({id:"QA-20261211-00A1B2C"})).status,"EXCLUDED");});
test("FISCAL-SNAPSHOT-13 browser source and missing tax metadata fail closed",()=>{assert.throws(()=>make(source({serverResolved:false})),/SERVER_SOURCE_REQUIRED/);assert.throws(()=>make(source({lines:[line({tax:undefined})]})),/OBJECT_REQUIRED/);assert.throws(()=>createCanonicalFiscalSnapshot({source:source(),issuer:{...issuer,source:"Browser"},sifConfig,invoice}),/ISSUER_SOURCE_INVALID/);});
test("FISCAL-SNAPSHOT-14 snapshots and mapping are deeply immutable",()=>{const s=make(),m=mapCanonicalFiscalSnapshotToAeat(s);assert.equal(Object.isFrozen(s.lines[0]),true);assert.equal(Object.isFrozen(m.breakdown),true);assert.throws(()=>{s.lines[0].grossAmountCents=1;},TypeError);});

test("FISCAL-SNAPSHOT-15 source system, tax rate and recipient validation cannot be inferred",()=>{
 assert.throws(()=>make(source({sourceSystem:"WIX_ECOM_ORDERS"})),/SOURCE_SYSTEM_MISMATCH/);
 assert.throws(()=>make(source({lines:[line({vatRateBps:undefined})]})),/RATE_INVALID/);
 assert.throws(()=>make(source(),{...invoice,fullInvoiceRequested:true,recipient:{...recipient,validated:false}}),/RECIPIENT_NOT_VALIDATED/);
});
test("FISCAL-SNAPSHOT-16 discounts cannot exceed line amount and duplicate line ids fail",()=>{
 assert.throws(()=>make(source({lines:[line({discountGrossCents:6500})]})),/LINE_NET_NOT_POSITIVE/);
 assert.throws(()=>make(source({lines:[line(),line()]})),/LINE_ID_DUPLICATE/);
});
test("FISCAL-SNAPSHOT-17 advance is tied to the same booking and cannot exceed its issued invoice",()=>{
 const lines=[line({grossAmountCents:6500,advanceAppliedCents:2000})];
 assert.throws(()=>make(source({type:"BOOKING_SETTLEMENT",bookingId:"BKG-1",lines}),invoice,{originalInvoice:{id:"A",number:"A-1",amountCents:2000,issued:true,type:"F2",issueDate:"10-12-2026",refundedToDateCents:0,appliedToDateCents:0,recipient:null,bookingId:"OTHER"}}),/ADVANCE_BOOKING_MISMATCH/);
 assert.throws(()=>make(source({type:"BOOKING_SETTLEMENT",bookingId:"BKG-1",lines}),invoice,{originalInvoice:{id:"A",number:"A-1",amountCents:1000,issued:true,type:"F2",issueDate:"10-12-2026",refundedToDateCents:0,appliedToDateCents:0,recipient:null,bookingId:"BKG-1"}}),/ADVANCE_APPLICATION_INVALID/);
});
test("FISCAL-SNAPSHOT-18 cumulative refunds cannot exceed original issued amount",()=>{
 assert.throws(()=>make(source({type:"TPV_REFUND",lines:[line({grossAmountCents:2000})]}),invoice,{originalInvoice:{id:"F2-1",number:"F2-0001",issueDate:"09-12-2026",type:"F2",amountCents:6500,refundedToDateCents:5000,issued:true,recipient:null}}),/REFUND_EXCEEDS_ORIGINAL/);
});

test("FISCAL-SNAPSHOT-19 invoice request flag and AEAT regime keys are explicit",()=>{
 assert.throws(()=>make(source(),{...invoice,fullInvoiceRequested:"true"}),/FULL_INVOICE_REQUEST_FLAG_REQUIRED/);
 assert.throws(()=>make(source({lines:[line({tax:{taxCode:"01",regimeKey:"12",classification:"S1"}})]})),/AEAT_TAX_CODE_INVALID/);
});
test("FISCAL-SNAPSHOT-20 mapped output retains explicit IRPF without inventing a default",()=>{
 const s=make(source({lines:[line({irpfRateBps:1500})]}));
 const mapped=mapCanonicalFiscalSnapshotToAeat(s);
 assert.equal(mapped.withholdings.length,1);
 assert.equal(mapped.withholdings[0].rateBps,1500);
 assert.equal(mapCanonicalFiscalSnapshotToAeat(make()).withholdings.length,0);
});

test("FISCAL-SNAPSHOT-21 issuer and SIF must match the authoritative singleton",()=>{
 assert.throws(()=>createCanonicalFiscalSnapshot({source:source(),issuer,sifConfig:{...sifConfig,taxId:"B00000002"},invoice}),/ISSUER_SIF_IDENTITY_MISMATCH/);
});
test("FISCAL-SNAPSHOT-22 prior partial advance applications are accumulated to prevent duplicate deduction",()=>{
 const prior={id:"ADV-1",number:"ADV-0001",amountCents:2000,issued:true,type:"F2",issueDate:"10-12-2026",refundedToDateCents:0,appliedToDateCents:1000,recipient:null,bookingId:"BKG-1"};
 assert.throws(()=>make(source({type:"BOOKING_SETTLEMENT",bookingId:"BKG-1",lines:[line({advanceAppliedCents:1500})]}),invoice,{originalInvoice:prior}),/ADVANCE_APPLICATION_INVALID/);
});

test("FISCAL-SNAPSHOT-23 amount above threshold becomes F1 with a validated recipient even without an explicit request",()=>{
 const s=make(source({lines:[line({grossAmountCents:300001})]}),{...invoice,recipient});
 assert.equal(s.invoice.type,"F1");
});

test("FISCAL-SNAPSHOT-24 snapshot trusts server tax amounts and rejects base/quota mismatches",()=>{
 assert.throws(()=>make(source({lines:[line({taxableBaseCents:5000,taxQuotaCents:1000})]})),/SERVER_TAX_TOTAL_MISMATCH/);
});


test("FISCAL-SNAPSHOT-25 SIF start date must be a real ISO calendar date",()=>{
 for(const value of ["2027-02-29","2027-13-01","2027-04-31","2027-00-10"]){
  assert.throws(()=>make(source(),invoice,{sifConfig:{...sifConfig,fechaInicioVerifactu:value}}),/AEAT_SNAPSHOT_SIF_DATE_INVALID/);
 }
});

test("FISCAL-SNAPSHOT-27 F1 refund without an explicit legal rectification reason is rejected",()=>{
 assert.throws(()=>make(source({type:"TPV_REFUND",lines:[line({grossAmountCents:2000})]}),invoice,{originalInvoice:{id:"F1-1",number:"F1-0001",issueDate:"09-12-2026",type:"F1",amountCents:6500,refundedToDateCents:0,issued:true,recipient}}),/RECTIFICATION_REASON_REQUIRED/);
});
test("FISCAL-SNAPSHOT-28 VAT, IRPF and surcharge amounts must match declared rates",()=>{
 assert.throws(()=>make(source({lines:[line({taxableBaseCents:5000,taxQuotaCents:1500})]})),/VAT_RATE_AMOUNT_MISMATCH/);
 assert.throws(()=>make(source({lines:[line({irpfRateBps:1500,irpfAmountCents:700})]})),/IRPF_RATE_AMOUNT_MISMATCH/);
 assert.throws(()=>make(source({lines:[line({surchargeRateBps:500,surchargeAmountCents:300})]})),/SURCHARGE_RATE_AMOUNT_MISMATCH/);
 const rounded=make(source({lines:[line({grossAmountCents:121,vatRateBps:2100,taxableBaseCents:100,taxQuotaCents:21})]}));
 assert.equal(rounded.lines[0].taxQuotaCents,21);
 const independentlyRounded=make(source({lines:[line({grossAmountCents:11100,vatRateBps:2100,taxableBaseCents:9174,taxQuotaCents:1926})]}));
 assert.equal(independentlyRounded.lines[0].taxQuotaCents,1926);
});

test("FISCAL-SNAPSHOT-29 F2 rectification requires explicit simplified-versus-unidentified-full-invoice nature",()=>{
 const original={id:"F2-NATURE",number:"F2-0002",issueDate:"09-12-2026",type:"F2",amountCents:6500,refundedToDateCents:0,issued:true,recipient:null};
 assert.throws(()=>make(source({type:"TPV_REFUND",lines:[line({grossAmountCents:2000})]}),invoice,{originalInvoice:original}),/ORIGINAL_F2_NATURE_REQUIRED/);
 const fullInvoice=make(source({type:"TPV_REFUND",rectificationReason:"R4",lines:[line({grossAmountCents:2000})]}),invoice,{originalInvoice:{...original,isSimplified:false}});
 assert.equal(fullInvoice.invoice.type,"R4");
 const simplified=make(source({type:"TPV_REFUND",lines:[line({grossAmountCents:2000})]}),invoice,{originalInvoice:{...original,isSimplified:true}});
 assert.equal(simplified.invoice.type,"R5");
});
