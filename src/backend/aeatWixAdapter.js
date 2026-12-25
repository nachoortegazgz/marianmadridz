import { createCanonicalFiscalSnapshot, mapCanonicalFiscalSnapshotToAeat } from "./aeatFiscalSnapshot.js";
import { resolveOrderFiscalTaxData, resolveOrderLedgerAmount } from "./fiscalOrderData.js";
import { sumConfirmedTpvPayments } from "./tpv/tpvSaleResolutionCore.js";
import { resolveCompletedRefunds } from "./refundTransactions.js";
import { findPendingTpvRefunds } from "./tpv/tpvRefundCore.js";
const PAID=new Set(["PAID","FULLY_PAID","PAID_FULL"]),TX_PAID=new Set(["SUCCEEDED","PAID","COMPLETED","CAPTURED"]);
const fail=(reason,extra={})=>Object.freeze({status:"FISCAL_DATA_INCOMPLETE",code:"AEAT_ORDER_RECONCILIATION_MISMATCH",reason,...extra});
const pending=(reason,extra={})=>Object.freeze({status:"TAX_MAPPING_PENDING",code:"AEAT_TAX_MAPPING_MISSING",reason,...extra});
function cents(value,field){const raw=value&&typeof value==="object"?value.amount:value;if(raw===undefined||raw===null||String(raw).trim()==="")throw new TypeError("AMOUNT_MISSING:"+field);const n=Number(raw),v=Math.round((n+Number.EPSILON)*100);if(!Number.isFinite(n)||n<0||!Number.isSafeInteger(v)||Math.abs(n*100-v)>0.000001)throw new TypeError("AMOUNT_INVALID:"+field);return v;}
function rateBps(value){const n=Number(value);if(!Number.isFinite(n)||n<0)throw new TypeError("TAX_RATE_INVALID");if(n===0)return 0;const b=n<=1?Math.round(n*10000):n<=100?Math.round(n*100):Math.round(n);if(![400,1000,2100].includes(b))throw new TypeError("TAX_RATE_UNSUPPORTED");return b;}
function taxFor(bps){return bps===0?null:{taxCode:"01",regimeKey:"01",classification:"S1"};}
function reconciliation(amountCents,evidenceType,evidenceId,transactionIds){return{verified:true,currency:"EUR",amountCents,evidenceType,evidenceId,transactionIds};}
function orderEvidence(order,orderTransactions,eventEvidence,expectedOrderId){
 const raw=order?.raw&&typeof order.raw==="object"?order.raw:order;
 const id=String(raw?._id||raw?.id||order?.orderId||"");
 const status=raw?.paymentStatus||order?.paymentStatus,currency=raw?.currency||order?.currency;
 if(!id||String(currency||"").toUpperCase()!=="EUR"||!PAID.has(String(status||"").toUpperCase()))return null;
 const root=orderTransactions?.orderTransactions||orderTransactions?.data?.orderTransactions||orderTransactions?.data||orderTransactions;
 const payments=Array.isArray(root)?root:Array.isArray(root?.payments)?root.payments:[];
 if(payments.length){
  const txOrderId=String(root?.orderId||expectedOrderId||order?.orderId||"");
  if(txOrderId!==id)return null;
  const good=payments.filter(p=>TX_PAID.has(String(p?.status||p?.paymentStatus||p?.transactionStatus||"").toUpperCase()));
  if(!good.length)return null;
  const ids=good.map(p=>String(p?._id||p?.id||p?.paymentId||""));
  if(ids.some(x=>!x))return null;
  return{rawOrder:raw,orderId:id,amountCents:good.reduce((s,p)=>s+cents(p.amount,"payment.amount"),0),transactionIds:ids,evidenceType:"WIX_ORDER_TRANSACTIONS",evidenceId:id};
 }
 if(eventEvidence?.verified===true&&eventEvidence.source==="WIX_ORDER_PAYMENT_STATUS_UPDATED"&&eventEvidence.orderId===id&&PAID.has(String(eventEvidence.paymentStatus||"").toUpperCase())&&eventEvidence.transactionId==="ORDER-"+id&&Number.isSafeInteger(eventEvidence.amountMinor)&&eventEvidence.amountMinor>0)
  return{rawOrder:raw,orderId:id,amountCents:eventEvidence.amountMinor,transactionIds:[eventEvidence.transactionId],evidenceType:"WIX_ORDER_PAYMENT_STATUS_UPDATED",evidenceId:id};
 return null;
}
function orderDiscountBaseByLine(order,items){
 const byLine=new Map(),known=new Set(items.map(item=>String(item?._id||item?.id||"")).filter(Boolean));
 let globalApplied=0,hasApplied=false;
 for(const discount of Array.isArray(order?.appliedDiscounts)?order.appliedDiscounts:[]){
  const allocations=Array.isArray(discount?.lineItemDiscounts)?discount.lineItemDiscounts:[];
  const couponAmount=discount?.coupon?.amount??discount?.merchantDiscount?.amount??0;
  if(cents(couponAmount,"appliedDiscounts.coupon.amount")>0&&!allocations.length)return{incomplete:true,reason:"APPLIED_DISCOUNT_LINE_ALLOCATION_MISSING"};
  if(String(discount?.discountType||"").toUpperCase()==="GLOBAL"&&!allocations.length)return{incomplete:true,reason:"GLOBAL_DISCOUNT_LINE_ALLOCATION_MISSING"};
  for(const allocation of allocations){
   const id=String(allocation?.id||allocation?._id||"");
   if(!id||!known.has(id))return{incomplete:true,reason:"APPLIED_DISCOUNT_LINE_ID_INVALID"};
   const amount=cents(allocation.totalDiscount,"appliedDiscounts.lineItemDiscounts.totalDiscount");
   byLine.set(id,(byLine.get(id)||0)+amount);hasApplied=true;
   if(String(discount?.discountType||"").toUpperCase()==="GLOBAL")globalApplied+=amount;
  }
 }
 const lineAmounts=[];
 for(let i=0;i<items.length;i++){
  const item=items[i],id=String(item?._id||item?.id||"");
  const itemDiscount=item?.totalDiscount==null?0:cents(item.totalDiscount,"lineItems.totalDiscount");
  const appliedDiscount=id?byLine.get(id)||0:0;
  if(itemDiscount>0&&appliedDiscount>0&&itemDiscount!==appliedDiscount)return{incomplete:true,reason:"LINE_DISCOUNT_SOURCE_MISMATCH",lineIndex:i};
  lineAmounts.push(appliedDiscount||itemDiscount);
 }
 const total=lineAmounts.reduce((sum,value)=>sum+value,0);
 const summaryDiscount=order?.priceSummary?.discount==null?0:cents(order.priceSummary.discount,"priceSummary.discount");
 if(summaryDiscount>0){
  const summaryBasis=globalApplied>0?globalApplied:total;
  if(summaryBasis!==summaryDiscount)return{incomplete:true,reason:"ORDER_DISCOUNT_SUMMARY_MISMATCH"};
 }
 if(hasApplied&&globalApplied>0&&summaryDiscount===0)return{incomplete:true,reason:"GLOBAL_DISCOUNT_SUMMARY_MISSING"};
 return{lineAmounts,total,summaryDiscount};
}
function orderLine(item,index,discountAmount,orderTaxIncludedFallback){
 const tax=item?.taxInfo;
 if(!tax||tax.taxExempt===true||Number(tax.exemptAmount?.amount??tax.exemptAmount??0)>0)return{pending:true,reason:"EXEMPTION_NOT_CONFIGURED"};
 const bps=rateBps(tax.taxRate??tax.taxBreakdown?.[0]?.rate);
 if(bps===0)return{pending:true,reason:"ZERO_RATE_NOT_CONFIGURED"};
 const base=cents(tax.taxableAmount,"line.taxableAmount"),quota=cents(tax.taxAmount,"line.taxAmount"),net=base+quota;
 let discountGross=0;
 if(discountAmount>0){
  if(typeof tax.taxIncludedInPrice==="boolean"&&typeof orderTaxIncludedFallback==="boolean"&&tax.taxIncludedInPrice!==orderTaxIncludedFallback)return{incomplete:true,reason:"LINE_TAX_INCLUSION_CONFLICT"};
  const taxIncluded=typeof tax.taxIncludedInPrice==="boolean"?tax.taxIncludedInPrice:orderTaxIncludedFallback;
  if(typeof taxIncluded!=="boolean")return{incomplete:true,reason:"LINE_DISCOUNT_TAX_INCLUSION_UNKNOWN"};
  discountGross=taxIncluded?discountAmount:Math.round(discountAmount*(10000+bps)/10000);
  const before=item.priceBeforeDiscounts,after=item.price,quantity=Number(item.quantity);
  if(before!=null&&after!=null&&Number.isFinite(quantity)&&quantity>0){
   const delta=cents(before,"line.priceBeforeDiscounts")*quantity-cents(after,"line.price")*quantity;
   if(delta<0||(delta>0&&delta!==discountAmount))return{incomplete:true,reason:"LINE_PRICE_DISCOUNT_RECONCILIATION_MISMATCH"};
  }
 }
 return{net,discountGross,line:{lineId:String(item._id||item.id||"ORDER_LINE_"+(index+1)),description:String(item.productName?.original||item.name||"Wix order line").slice(0,500),grossAmountCents:net+discountGross,discountGrossCents:discountGross,advanceAppliedCents:0,taxableBaseCents:base,taxQuotaCents:quota,vatRateBps:bps,tax:taxFor(bps)}};
}
export function buildAeatSnapshotFromWix(input={}){
 try{const type=input.sourceType||"ECOM_ORDER";if(!["ECOM_ORDER","BOOKING_ADVANCE"].includes(type))return fail("ORDER_SOURCE_TYPE_UNSUPPORTED");const order=input.order,evidence=orderEvidence(order,input.orderTransactions,input.eventPaymentEvidence,input.orderId);if(!evidence)return fail("CONFIRMED_PAYMENT_EVIDENCE_MISSING");const rawOrder=evidence.rawOrder,total=cents(resolveOrderLedgerAmount(rawOrder),"order.total");if(total!==evidence.amountCents)return fail("ORDER_TRANSACTION_AMOUNT_MISMATCH",{totalCents:total,paidCents:evidence.amountCents});const items=Array.isArray(rawOrder?.lineItems)?rawOrder.lineItems:[];if(!items.length)return fail("ORDER_LINES_MISSING");if(rawOrder.taxInfo?.taxExempt===true||Number(rawOrder.taxInfo?.totalExempt?.amount??rawOrder.taxInfo?.totalExempt??0)>0)return pending("EXEMPTION_NOT_CONFIGURED");for(let i=0;i<items.length;i++){const t=items[i]?.taxInfo,r=t?.taxRate??t?.taxBreakdown?.[0]?.rate;if(Number(r)===0||t?.taxExempt===true||Number(t?.exemptAmount?.amount??t?.exemptAmount??0)>0)return pending("TAX_MAPPING_OR_EXEMPTION_NOT_CONFIGURED",{lineIndex:i});}const discountMap=orderDiscountBaseByLine(rawOrder,items);if(discountMap.incomplete)return fail(discountMap.reason);const taxData=resolveOrderFiscalTaxData(rawOrder),lines=[];let netTotal=0;for(let i=0;i<items.length;i++){const m=orderLine(items[i],i,discountMap.lineAmounts[i],rawOrder.taxIncludedInPrices);if(m.pending)return pending(m.reason,{lineIndex:i});if(m.incomplete)return fail(m.reason,{lineIndex:i});lines.push(m.line);netTotal+=m.net;}if(netTotal!==total||Math.round(taxData.taxBase*100)+Math.round(taxData.taxAmount*100)!==total)return fail("ORDER_LINES_DO_NOT_RECONCILE",{netTotalCents:netTotal,totalCents:total});const snapshot=createCanonicalFiscalSnapshot({source:{type,id:evidence.orderId,sourceSystem:type==="BOOKING_ADVANCE"?"WIX_BOOKINGS":"WIX_ECOM_ORDERS",serverResolved:true,operationCategory:input.operationCategory,bookingId:type==="BOOKING_ADVANCE"?String(input.bookingId||""):undefined,lines,paymentReconciliation:reconciliation(total,evidence.evidenceType,evidence.evidenceId,evidence.transactionIds)},issuer:input.issuer,sifConfig:input.sifConfig,invoice:input.invoice});return Object.freeze({status:"READY",code:null,snapshot,aeat:mapCanonicalFiscalSnapshotToAeat(snapshot)});}catch(error){return fail(String(error?.message||"AEAT_WIX_ORDER_INVALID"));}
}
function tpvLines(preparation,advanceApplication){if(!Array.isArray(preparation?.lineas)||!preparation.lineas.length)throw new TypeError("TPV_PREPARATION_REQUIRED");const lines=[];let total=0;for(let i=0;i<preparation.lineas.length;i++){const l=preparation.lineas[i],rows=Array.isArray(l.desgloseImpuestos)?l.desgloseImpuestos:[];if(rows.length!==1)throw new TypeError("TPV_TAX_BREAKDOWN_UNSUPPORTED");const bps=rateBps(rows[0].rate??rows[0].taxRate??rows[0].taxRateBps);if(bps===0)return{pending:true,lineIndex:i};const base=cents(l.subtotalNeto,"tpv.subtotalNeto"),quota=cents(l.impuestosImporte,"tpv.impuestosImporte");if(rows[0].taxableAmount!=null&&cents(rows[0].taxableAmount,"tpv.taxableAmount")!==base)throw new TypeError("TPV_TAX_BASE_MISMATCH");if(rows[0].taxAmount!=null&&cents(rows[0].taxAmount,"tpv.taxAmount")!==quota)throw new TypeError("TPV_TAX_QUOTA_MISMATCH");const id=String(l._id||"TPV_LINE_"+(i+1)),advance=Number(advanceApplication?.byLineId?.[id]||0);if(!Number.isSafeInteger(advance)||advance<0)throw new TypeError("TPV_ADVANCE_INVALID");total+=base+quota;lines.push({lineId:id,description:String(l.concepto||"Servicio TPV").slice(0,500),grossAmountCents:base+quota+advance,discountGrossCents:0,advanceAppliedCents:advance,taxableBaseCents:base,taxQuotaCents:quota,vatRateBps:bps,tax:taxFor(bps)});}return{lines,total};}
export function buildAeatSnapshotFromTpv(input={}){try{const sale=input.saleRecord,prep=input.preparation;if(!sale||sale.status!=="CONFIRMADA"||sale.orderPaymentStatus!=="PAID"||sale.requiresReconciliation===true||!Array.isArray(sale.paymentSelection))return fail("TPV_SALE_NOT_CONFIRMED");const paid=sumConfirmedTpvPayments(sale.paymentSelection);if(!Number.isSafeInteger(sale.totalVentaMinor)||paid!==sale.totalVentaMinor)return fail("TPV_PAYMENT_TOTAL_MISMATCH");const mapped=tpvLines(prep,input.advanceApplication||null);if(mapped.pending)return pending("ZERO_RATE_NOT_CONFIGURED",{lineIndex:mapped.lineIndex});if(mapped.total!==cents(prep.totalVenta,"tpv.totalVenta")||mapped.total!==paid)return fail("TPV_PREPARATION_PAYMENT_MISMATCH");const type=input.sourceType||"TPV_SALE";if(!["TPV_SALE","BOOKING_SETTLEMENT"].includes(type))return fail("TPV_SOURCE_TYPE_UNSUPPORTED");const ids=sale.paymentSelection.filter(p=>p?.confirmed===true&&p?.ledgerMovementId).map(p=>String(p.paymentIntentId||p.paymentId||p.ledgerMovementId));const snapshot=createCanonicalFiscalSnapshot({source:{type,id:String(sale._id||sale.saleId||input.sourceId||""),sourceSystem:"TPV_TRANSACTIONS",serverResolved:true,operationCategory:input.operationCategory,bookingId:type==="BOOKING_SETTLEMENT"?String(input.bookingId||""):undefined,lines:mapped.lines,paymentReconciliation:reconciliation(paid,"TPV_CONFIRMED_PAYMENT_SELECTION",String(sale._id||sale.saleId||""),ids)},issuer:input.issuer,sifConfig:input.sifConfig,invoice:input.invoice,...(input.originalInvoice?{originalInvoice:input.originalInvoice}:{})});return Object.freeze({status:"READY",code:null,snapshot,aeat:mapCanonicalFiscalSnapshotToAeat(snapshot)});}catch(error){return fail(String(error?.message||"AEAT_TPV_INVALID"));}}
export function buildAeatRefundSnapshot(input={}){try{const ecom=input.refundSource==="ECOM";let amount,id,ids,evidenceType;if(ecom){const root=input.orderTransactions?.orderTransactions||input.orderTransactions,complete=resolveCompletedRefunds(root),entry=complete.find(x=>x.refundId===String(input.refundId||""));if(!entry)return fail("ECOM_REFUND_NOT_CONFIRMED");amount=cents(entry.refundAmount,"refund.amount");id=entry.refundId;const raw=root.refunds.find(x=>String(x.id||x._id||"")===id);ids=(raw.transactions||[]).filter(x=>String(x.refundStatus||"").toUpperCase()==="SUCCEEDED").map(x=>String(x.id||x._id||"")).filter(Boolean);evidenceType="WIX_ORDER_REFUND_TRANSACTIONS";}else{
   const r=input.refundRecord,sessionId=String(r?.sessionId||"").trim(),refundId=String(r?.refundId||"").trim();
   if(r?.status!=="CONFIRMADO"||!Number.isSafeInteger(r.amountMinor)||r.amountMinor<=0||!sessionId||!refundId||
      !Array.isArray(input.refundRecords)||!Array.isArray(input.refundPayments)||!Array.isArray(input.cashMovements)||
      !input.refundRecords.some(x=>x===r||String(x?.refundId||"")===refundId&&x?.status==="CONFIRMADO"))return fail("TPV_REFUND_NOT_CONFIRMED");
   const pendingRefunds=findPendingTpvRefunds({refundRecords:input.refundRecords,payments:input.refundPayments,movements:input.cashMovements,sessionId});
   if(pendingRefunds.some(x=>String(x?.refundId||"")===refundId))return fail("TPV_REFUND_LEDGER_RECONCILIATION_PENDING");
   const matchedPayments=input.refundPayments.filter(x=>x?.status==="REEMBOLSO_CONFIRMADO"&&x.payload?.refundId===refundId&&String(x.sessionId||"")===sessionId);
   const matchedMovements=input.cashMovements.filter(x=>x?.status==="CONFIRMADO"&&x.movementType==="DEVOLUCION_EFECTIVO"&&x.payload?.refundId===refundId&&String(x.sessionId||"")===sessionId);
   ids=[...matchedPayments.map(x=>String(x._id||x.paymentId||"")), ...matchedMovements.map(x=>String(x._id||""))].filter(Boolean);
   if(!ids.length)return fail("TPV_REFUND_CONFIRMED_LEDGER_EVIDENCE_MISSING");
   amount=r.amountMinor;id=refundId;evidenceType="TPV_CONFIRMED_REFUND_LEDGER";
  }if(!id||!Array.isArray(input.lines)||!input.lines.length||!ids.length)return fail("REFUND_FISCAL_EVIDENCE_MISSING");const type=ecom?"ECOM_REFUND":"TPV_REFUND",snapshot=createCanonicalFiscalSnapshot({source:{type,id,sourceSystem:ecom?"WIX_ECOM_ORDERS":"TPV_TRANSACTIONS",serverResolved:true,operationCategory:input.operationCategory,lines:input.lines,rectificationReason:input.rectificationReason,paymentReconciliation:reconciliation(-amount,evidenceType,id,ids)},issuer:input.issuer,sifConfig:input.sifConfig,invoice:input.invoice,originalInvoice:input.originalInvoice});return Object.freeze({status:"READY",code:null,snapshot,aeat:mapCanonicalFiscalSnapshotToAeat(snapshot)});}catch(error){return fail(String(error?.message||"AEAT_REFUND_INVALID"));}}
