const changeActions = new Set(["UPDATE_USER", "CREATE_PLANNING", "RISK_WRITE", "GUARDAR_PLAN_ANUAL"]);

export const isCompletedChange = (event: { action: string; status: string }) =>
  changeActions.has(event.action) && event.status === "EXITO";
