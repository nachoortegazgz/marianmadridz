import test from "node:test";
import assert from "node:assert/strict";
import { getCmsMaintenanceMode, authorizeCmsDraftHook, CMS_MAINTENANCE_MODE } from "../cmsDraftMaintenancePolicy.js";

const owner = { userRole: "siteOwner" };
test("CMS-DRAFT-POLICY-01 allows siteOwner only on owned collections in Draft", async () => {
  assert.equal(getCmsMaintenanceMode({productionApproved:false,maintenanceEnabled:true}), CMS_MAINTENANCE_MODE.DRAFT);
  for (const collectionName of ["MovimientosCaja","LibroAsientosContablesDetalle","HistoricoCierresZ","RegistrosHorariosStaff","AeatFiscalLedger","AeatFiscalOutbox","RawSourceOutbox","RegistroIntegracion","ServiciosCatalogo","ComplementosCatalogo","ConfigRegistroJornada"]) {
    assert.equal((await authorizeCmsDraftHook({collectionName,context:owner,operation:"UPDATE",config:{productionApproved:false,maintenanceEnabled:true}})).allowed,true);
  }
  assert.equal((await authorizeCmsDraftHook({collectionName:"MovimientosCaja",context:{userRole:"Admin"},operation:"REMOVE",config:{productionApproved:false,maintenanceEnabled:true}})).allowed,false);
  assert.equal((await authorizeCmsDraftHook({collectionName:"MovimientosCaja",operation:"REMOVE",config:{productionApproved:false,maintenanceEnabled:true}})).allowed,false);
  assert.equal((await authorizeCmsDraftHook({collectionName:"Bookings/Bookings",context:owner,operation:"REMOVE",config:{productionApproved:false,maintenanceEnabled:true}})).allowed,false);
});
test("CMS-DRAFT-POLICY-02 production and disabled flag fail closed even for siteOwner", async () => {
  for (const config of [{productionApproved:true,maintenanceEnabled:true},{productionApproved:false,maintenanceEnabled:false},{productionApproved:undefined,maintenanceEnabled:true}]) {
    assert.equal(getCmsMaintenanceMode(config),CMS_MAINTENANCE_MODE.LOCKED);
    assert.equal((await authorizeCmsDraftHook({collectionName:"MovimientosCaja",context:owner,operation:"REMOVE",config})).allowed,false);
    assert.equal((await authorizeCmsDraftHook({collectionName:"AeatFiscalOutbox",context:owner,operation:"UPDATE",config})).allowed,false);
  }
});
