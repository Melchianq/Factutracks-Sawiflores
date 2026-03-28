-- ============================================================
--  MIGRACIÓN: Sistema de Suscripciones
--  Ejecutar sobre la base de datos existente
-- ============================================================

-- Agregar campos de suscripción a la tabla empresas
ALTER TABLE empresas
  ADD COLUMN suscripcion_estado  ENUM('activa','vencida','suspendida','trial','cancelada')
                                  NOT NULL DEFAULT 'trial'
                                  AFTER activo,
  ADD COLUMN suscripcion_plan    ENUM('trial','mensual','anual')
                                  NOT NULL DEFAULT 'trial'
                                  AFTER suscripcion_estado,
  ADD COLUMN suscripcion_inicio  DATE
                                  AFTER suscripcion_plan,
  ADD COLUMN suscripcion_vence   DATE
                                  AFTER suscripcion_inicio,
  ADD COLUMN suscripcion_nota    VARCHAR(300)
                                  AFTER suscripcion_vence;

-- Tabla de pagos / historial de suscripción
CREATE TABLE suscripcion_pagos (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  empresa_id      INT UNSIGNED    NOT NULL,
  fecha_pago      DATE            NOT NULL,
  monto           DECIMAL(10,2)   NOT NULL,
  moneda          CHAR(3)         NOT NULL DEFAULT 'USD',
  plan            ENUM('trial','mensual','anual') NOT NULL DEFAULT 'mensual',
  periodo_desde   DATE            NOT NULL,
  periodo_hasta   DATE            NOT NULL,
  metodo_pago     VARCHAR(80),                    -- Transferencia, PayPal, etc.
  referencia      VARCHAR(150),                   -- N° de transacción
  estado          ENUM('confirmado','pendiente','rechazado') NOT NULL DEFAULT 'confirmado',
  notas           VARCHAR(300),
  registrado_por  INT UNSIGNED,                   -- usuario superadmin que lo registró
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pago_empresa   FOREIGN KEY (empresa_id)     REFERENCES empresas(id),
  CONSTRAINT fk_pago_usuario   FOREIGN KEY (registrado_por) REFERENCES usuarios(id),
  INDEX idx_pago_empresa (empresa_id),
  INDEX idx_pago_fecha   (fecha_pago)
);

-- Activar el primer mes de trial para empresas existentes
UPDATE empresas
SET
  suscripcion_estado = 'trial',
  suscripcion_plan   = 'trial',
  suscripcion_inicio = CURDATE(),
  suscripcion_vence  = DATE_ADD(CURDATE(), INTERVAL 30 DAY)
WHERE suscripcion_inicio IS NULL;
