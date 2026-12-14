-- Instalación desde la raíz: node scripts/setup-user-accountability.mjs
-- Vista previa sin conectarse: node scripts/setup-user-accountability.mjs --dry-run
-- Crear antes de desplegar el código: el login y las escrituras requieren auditoría.
-- Permisos: creador con bigquery.tables.create y bigquery.jobs.create;
-- runtime con bigquery.jobs.create, tables.getData y tables.updateData.
-- Sin vencimiento automático; acordar retención y acceso a datos con el dueño.
CREATE TABLE IF NOT EXISTS `forus-cl-planificacion.Planificacion.ft_cl_planificacion_TB_USUARIOS_ING_ACCOUNTABILITY`
(
  evento_id STRING NOT NULL OPTIONS(description='UUID del evento'),
  operacion_id STRING NOT NULL OPTIONS(description='UUID que relaciona inicio y resultado de una operación'),
  fecha_evento TIMESTAMP NOT NULL OPTIONS(description='Fecha UTC generada en BigQuery'),
  usuario_email STRING NOT NULL,
  usuario_id STRING NOT NULL,
  usuario_nombre STRING,
  usuario_rol STRING,
  accion STRING NOT NULL,
  modulo STRING NOT NULL,
  descripcion STRING NOT NULL,
  recurso STRING,
  registro_id STRING,
  estado STRING NOT NULL OPTIONS(description='INICIADO, EXITO, ERROR o NO_CONFIRMADO'),
  ruta STRING,
  metodo STRING,
  datos_anteriores JSON,
  datos_nuevos JSON
)
PARTITION BY DATE(fecha_evento)
CLUSTER BY usuario_email, modulo, accion
OPTIONS(description='Bitácora de accesos y escrituras de la plataforma de planificación financiera.');
