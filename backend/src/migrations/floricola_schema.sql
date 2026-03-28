-- ============================================================
--  SISTEMA DE GESTIÓN FLORÍCOLA
--  Base de datos MySQL — Modelo Completo
--  Multi-finca | Multi-país | Códigos de barras | Multi-canal
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;
SET NAMES utf8mb4;

-- ============================================================
-- 1. ORGANIZACIÓN Y FINCAS
-- ============================================================

CREATE TABLE empresas (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre          VARCHAR(150)    NOT NULL,
    ruc_tax_id      VARCHAR(30),
    pais            VARCHAR(80)     NOT NULL,
    ciudad          VARCHAR(80),
    direccion       VARCHAR(255),
    telefono        VARCHAR(30),
    email           VARCHAR(120),
    logo_url        VARCHAR(500),
    activo          TINYINT(1)      NOT NULL DEFAULT 1,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE fincas (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    empresa_id      INT UNSIGNED    NOT NULL,
    nombre          VARCHAR(150)    NOT NULL,
    codigo          VARCHAR(10)     NOT NULL UNIQUE,   -- Ej: ECU01, USA02
    pais            VARCHAR(80)     NOT NULL,
    ciudad          VARCHAR(80),
    direccion       VARCHAR(255),
    zona_horaria    VARCHAR(60)     NOT NULL DEFAULT 'America/Guayaquil',
    hectareas       DECIMAL(8,2),
    activo          TINYINT(1)      NOT NULL DEFAULT 1,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_finca_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)
);

CREATE TABLE bloques (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    finca_id        INT UNSIGNED    NOT NULL,
    nombre          VARCHAR(80)     NOT NULL,      -- Ej: "Bloque A", "Invernadero 3"
    codigo          VARCHAR(20)     NOT NULL,
    area_m2         DECIMAL(10,2),
    descripcion     VARCHAR(255),
    activo          TINYINT(1)      NOT NULL DEFAULT 1,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_bloque_finca FOREIGN KEY (finca_id) REFERENCES fincas(id),
    UNIQUE KEY uq_bloque_codigo (finca_id, codigo)
);

CREATE TABLE camas (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    bloque_id       INT UNSIGNED    NOT NULL,
    codigo          VARCHAR(20)     NOT NULL,      -- Ej: "C-01", "C-02"
    variedad_id     INT UNSIGNED,                  -- Variedad sembrada actualmente
    num_plantas     SMALLINT UNSIGNED,
    largo_metros    DECIMAL(6,2),
    ancho_metros    DECIMAL(6,2),
    fecha_siembra   DATE,
    activo          TINYINT(1)      NOT NULL DEFAULT 1,
    observaciones   VARCHAR(500),
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_cama_bloque FOREIGN KEY (bloque_id) REFERENCES bloques(id),
    UNIQUE KEY uq_cama_codigo (bloque_id, codigo)
);

-- ============================================================
-- 2. CATÁLOGO DE PRODUCTOS
-- ============================================================

CREATE TABLE variedades (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    empresa_id      INT UNSIGNED,                  -- NULL = variedad global del sistema
    nombre          VARCHAR(100)    NOT NULL,
    nombre_comercial VARCHAR(100),
    tipo_flor       ENUM('rosa','clavel','gypsophila','limonium','crisantemo','lilium','otro') NOT NULL DEFAULT 'rosa',
    color_principal VARCHAR(60),
    color_secundario VARCHAR(60),
    dias_al_corte   SMALLINT UNSIGNED NOT NULL DEFAULT 60,   -- Días desde pinch hasta cosecha
    activo          TINYINT(1)      NOT NULL DEFAULT 1,
    descripcion     VARCHAR(500),
    imagen_url      VARCHAR(500),
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_variedad_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)
);

CREATE TABLE grados (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre          VARCHAR(50)     NOT NULL,      -- Fancy, Select, Standard, Export, National
    descripcion     VARCHAR(255),
    orden           TINYINT UNSIGNED NOT NULL DEFAULT 1,   -- Para ordenar en reportes
    activo          TINYINT(1)      NOT NULL DEFAULT 1
);

CREATE TABLE longitudes (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    cms             SMALLINT UNSIGNED NOT NULL,    -- 40, 50, 60, 70, 80, 90
    etiqueta        VARCHAR(20)     NOT NULL,      -- "40cm", "50cm", etc.
    activo          TINYINT(1)      NOT NULL DEFAULT 1
);

-- Precio base por variedad + grado + longitud (usado en cotizaciones y órdenes)
CREATE TABLE precios_catalogo (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    empresa_id      INT UNSIGNED    NOT NULL,
    variedad_id     INT UNSIGNED    NOT NULL,
    grado_id        INT UNSIGNED    NOT NULL,
    longitud_id     INT UNSIGNED    NOT NULL,
    precio          DECIMAL(10,4)   NOT NULL,
    moneda          CHAR(3)         NOT NULL DEFAULT 'USD',
    vigente_desde   DATE            NOT NULL,
    vigente_hasta   DATE,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_precio_empresa   FOREIGN KEY (empresa_id)   REFERENCES empresas(id),
    CONSTRAINT fk_precio_variedad  FOREIGN KEY (variedad_id)  REFERENCES variedades(id),
    CONSTRAINT fk_precio_grado     FOREIGN KEY (grado_id)     REFERENCES grados(id),
    CONSTRAINT fk_precio_longitud  FOREIGN KEY (longitud_id)  REFERENCES longitudes(id)
);

-- ============================================================
-- 3. USUARIOS Y SEGURIDAD
-- ============================================================

CREATE TABLE usuarios (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    empresa_id      INT UNSIGNED    NOT NULL,
    nombre          VARCHAR(120)    NOT NULL,
    apellido        VARCHAR(120)    NOT NULL,
    email           VARCHAR(150)    NOT NULL UNIQUE,
    password_hash   VARCHAR(255)    NOT NULL,
    rol             ENUM('superadmin','admin_finca','supervisor','vendedor','operario') NOT NULL DEFAULT 'operario',
    telefono        VARCHAR(30),
    activo          TINYINT(1)      NOT NULL DEFAULT 1,
    ultimo_login    DATETIME,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_usuario_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)
);

-- Qué fincas puede ver/operar cada usuario
CREATE TABLE usuario_fincas (
    usuario_id      INT UNSIGNED    NOT NULL,
    finca_id        INT UNSIGNED    NOT NULL,
    PRIMARY KEY (usuario_id, finca_id),
    CONSTRAINT fk_uf_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    CONSTRAINT fk_uf_finca   FOREIGN KEY (finca_id)   REFERENCES fincas(id)
);

CREATE TABLE refresh_tokens (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    usuario_id      INT UNSIGNED    NOT NULL,
    token_hash      VARCHAR(255)    NOT NULL,
    expires_at      DATETIME        NOT NULL,
    revocado        TINYINT(1)      NOT NULL DEFAULT 0,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_rt_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- ============================================================
-- 4. PRODUCCIÓN — PINCHES Y COSECHAS
-- ============================================================

CREATE TABLE pinches (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    cama_id         INT UNSIGNED    NOT NULL,
    variedad_id     INT UNSIGNED    NOT NULL,
    fecha_pinch     DATE            NOT NULL,
    fecha_esperada_corte DATE       NOT NULL,   -- fecha_pinch + días_al_corte de la variedad
    num_tallos_esperados SMALLINT UNSIGNED,
    usuario_id      INT UNSIGNED    NOT NULL,
    observaciones   VARCHAR(500),
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pinch_cama     FOREIGN KEY (cama_id)     REFERENCES camas(id),
    CONSTRAINT fk_pinch_variedad FOREIGN KEY (variedad_id) REFERENCES variedades(id),
    CONSTRAINT fk_pinch_usuario  FOREIGN KEY (usuario_id)  REFERENCES usuarios(id)
);

CREATE TABLE cosechas (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    cama_id         INT UNSIGNED    NOT NULL,
    pinch_id        INT UNSIGNED,               -- NULL si no se vinculó a un pinch específico
    variedad_id     INT UNSIGNED    NOT NULL,
    fecha_cosecha   DATE            NOT NULL,
    tallos_cosechados SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    tallos_descartados SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    motivo_descarte VARCHAR(255),
    usuario_id      INT UNSIGNED    NOT NULL,
    observaciones   VARCHAR(500),
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_cosecha_cama     FOREIGN KEY (cama_id)     REFERENCES camas(id),
    CONSTRAINT fk_cosecha_pinch    FOREIGN KEY (pinch_id)    REFERENCES pinches(id),
    CONSTRAINT fk_cosecha_variedad FOREIGN KEY (variedad_id) REFERENCES variedades(id),
    CONSTRAINT fk_cosecha_usuario  FOREIGN KEY (usuario_id)  REFERENCES usuarios(id)
);

-- ============================================================
-- 5. BUNCHES — INVENTARIO Y CÓDIGOS DE BARRAS
-- ============================================================

CREATE TABLE bunches (
    id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    codigo_barras       VARCHAR(80)     NOT NULL UNIQUE,   -- Código escaneado
    finca_id            INT UNSIGNED    NOT NULL,
    variedad_id         INT UNSIGNED    NOT NULL,
    grado_id            INT UNSIGNED    NOT NULL,
    longitud_id         INT UNSIGNED    NOT NULL,
    fecha_corte         DATE            NOT NULL,
    fecha_armado        DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    num_tallos          TINYINT UNSIGNED NOT NULL DEFAULT 25,
    estado              ENUM('en_frio','reservado','vendido','despachado','baja') NOT NULL DEFAULT 'en_frio',
    cosecha_id          INT UNSIGNED,               -- De qué cosecha provienen los tallos
    usuario_armado_id   INT UNSIGNED    NOT NULL,
    precio_unitario     DECIMAL(10,4),              -- Precio al momento de armar
    moneda              CHAR(3)         NOT NULL DEFAULT 'USD',
    observaciones       VARCHAR(500),
    created_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_bunch_finca    FOREIGN KEY (finca_id)    REFERENCES fincas(id),
    CONSTRAINT fk_bunch_variedad FOREIGN KEY (variedad_id) REFERENCES variedades(id),
    CONSTRAINT fk_bunch_grado    FOREIGN KEY (grado_id)    REFERENCES grados(id),
    CONSTRAINT fk_bunch_longitud FOREIGN KEY (longitud_id) REFERENCES longitudes(id),
    CONSTRAINT fk_bunch_cosecha  FOREIGN KEY (cosecha_id)  REFERENCES cosechas(id),
    CONSTRAINT fk_bunch_usuario  FOREIGN KEY (usuario_armado_id) REFERENCES usuarios(id),
    INDEX idx_bunch_finca   (finca_id),
    INDEX idx_bunch_estado  (estado),
    INDEX idx_bunch_fecha   (fecha_corte),
    INDEX idx_bunch_variedad (variedad_id)
);

-- Movimientos de inventario de cada bunch (trazabilidad completa)
CREATE TABLE bunch_movimientos (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    bunch_id        INT UNSIGNED    NOT NULL,
    estado_anterior ENUM('en_frio','reservado','vendido','despachado','baja'),
    estado_nuevo    ENUM('en_frio','reservado','vendido','despachado','baja') NOT NULL,
    motivo          VARCHAR(255),
    referencia_id   INT UNSIGNED,               -- ID de la orden o caja relacionada
    referencia_tipo VARCHAR(50),                -- 'orden', 'caja', 'inventario', 'ajuste'
    usuario_id      INT UNSIGNED    NOT NULL,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bm_bunch   FOREIGN KEY (bunch_id)   REFERENCES bunches(id),
    CONSTRAINT fk_bm_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- Sesiones de inventario (conteo físico en cuarto frío)
CREATE TABLE inventarios (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    finca_id        INT UNSIGNED    NOT NULL,
    nombre          VARCHAR(150)    NOT NULL,   -- "Inventario Semanal 20-Mar-2026"
    fecha_inicio    DATETIME        NOT NULL,
    fecha_fin       DATETIME,
    estado          ENUM('en_proceso','finalizado','cancelado') NOT NULL DEFAULT 'en_proceso',
    usuario_id      INT UNSIGNED    NOT NULL,
    observaciones   VARCHAR(500),
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_inv_finca   FOREIGN KEY (finca_id)   REFERENCES fincas(id),
    CONSTRAINT fk_inv_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE TABLE inventario_detalle (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    inventario_id   INT UNSIGNED    NOT NULL,
    bunch_id        INT UNSIGNED    NOT NULL,
    scanned_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    usuario_id      INT UNSIGNED    NOT NULL,
    CONSTRAINT fk_id_inventario FOREIGN KEY (inventario_id) REFERENCES inventarios(id),
    CONSTRAINT fk_id_bunch      FOREIGN KEY (bunch_id)      REFERENCES bunches(id),
    CONSTRAINT fk_id_usuario    FOREIGN KEY (usuario_id)    REFERENCES usuarios(id),
    UNIQUE KEY uq_inventario_bunch (inventario_id, bunch_id)
);

-- ============================================================
-- 6. CLIENTES Y CANALES DE VENTA
-- ============================================================

CREATE TABLE clientes (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    empresa_id      INT UNSIGNED    NOT NULL,
    nombre          VARCHAR(150)    NOT NULL,
    razon_social    VARCHAR(200),
    ruc_tax_id      VARCHAR(30),
    tipo            ENUM('broker','exportadora','mercado_local','online','floreria','otro') NOT NULL,
    pais            VARCHAR(80),
    ciudad          VARCHAR(80),
    direccion       VARCHAR(255),
    email           VARCHAR(150),
    telefono        VARCHAR(30),
    contacto_nombre VARCHAR(120),
    credito_dias    TINYINT UNSIGNED NOT NULL DEFAULT 0,
    activo          TINYINT(1)      NOT NULL DEFAULT 1,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_cliente_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)
);

-- ============================================================
-- 7. ÓRDENES DE VENTA
-- ============================================================

CREATE TABLE ordenes (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    numero          VARCHAR(30)     NOT NULL UNIQUE,   -- ECU01-2026-000123
    empresa_id      INT UNSIGNED    NOT NULL,
    finca_id        INT UNSIGNED    NOT NULL,
    cliente_id      INT UNSIGNED    NOT NULL,
    canal           ENUM('broker','exportadora','mercado_local','online','floreria','otro') NOT NULL,
    fecha_orden     DATE            NOT NULL,
    fecha_entrega   DATE,
    estado          ENUM('borrador','confirmada','en_picking','lista','despachada','facturada','cancelada') NOT NULL DEFAULT 'borrador',
    moneda          CHAR(3)         NOT NULL DEFAULT 'USD',
    subtotal        DECIMAL(12,4)   NOT NULL DEFAULT 0,
    descuento       DECIMAL(12,4)   NOT NULL DEFAULT 0,
    impuestos       DECIMAL(12,4)   NOT NULL DEFAULT 0,
    total           DECIMAL(12,4)   NOT NULL DEFAULT 0,
    notas           TEXT,
    usuario_creado_id INT UNSIGNED  NOT NULL,
    usuario_vendedor_id INT UNSIGNED,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_orden_empresa  FOREIGN KEY (empresa_id)         REFERENCES empresas(id),
    CONSTRAINT fk_orden_finca    FOREIGN KEY (finca_id)           REFERENCES fincas(id),
    CONSTRAINT fk_orden_cliente  FOREIGN KEY (cliente_id)         REFERENCES clientes(id),
    CONSTRAINT fk_orden_creador  FOREIGN KEY (usuario_creado_id)  REFERENCES usuarios(id),
    CONSTRAINT fk_orden_vendedor FOREIGN KEY (usuario_vendedor_id) REFERENCES usuarios(id),
    INDEX idx_orden_finca  (finca_id),
    INDEX idx_orden_estado (estado),
    INDEX idx_orden_fecha  (fecha_orden)
);

-- Lo que el cliente pidió (por variedad/grado/longitud/cantidad)
CREATE TABLE orden_items (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    orden_id        INT UNSIGNED    NOT NULL,
    variedad_id     INT UNSIGNED    NOT NULL,
    grado_id        INT UNSIGNED    NOT NULL,
    longitud_id     INT UNSIGNED    NOT NULL,
    tallos_pedidos  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    tallos_asignados SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    precio_unitario DECIMAL(10,4)   NOT NULL,
    subtotal        DECIMAL(12,4)   NOT NULL DEFAULT 0,
    CONSTRAINT fk_oi_orden    FOREIGN KEY (orden_id)    REFERENCES ordenes(id),
    CONSTRAINT fk_oi_variedad FOREIGN KEY (variedad_id) REFERENCES variedades(id),
    CONSTRAINT fk_oi_grado    FOREIGN KEY (grado_id)    REFERENCES grados(id),
    CONSTRAINT fk_oi_longitud FOREIGN KEY (longitud_id) REFERENCES longitudes(id)
);

-- Bunches asignados a una orden (mediante escaneo en picking)
CREATE TABLE orden_bunches (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    orden_id        INT UNSIGNED    NOT NULL,
    bunch_id        INT UNSIGNED    NOT NULL,
    scanned_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    usuario_id      INT UNSIGNED    NOT NULL,
    CONSTRAINT fk_ob_orden   FOREIGN KEY (orden_id)   REFERENCES ordenes(id),
    CONSTRAINT fk_ob_bunch   FOREIGN KEY (bunch_id)   REFERENCES bunches(id),
    CONSTRAINT fk_ob_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    UNIQUE KEY uq_orden_bunch (orden_id, bunch_id)
);

-- ============================================================
-- 8. DESPACHO Y CAJAS
-- ============================================================

CREATE TABLE cajas (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    codigo          VARCHAR(50)     NOT NULL UNIQUE,
    orden_id        INT UNSIGNED    NOT NULL,
    tipo_caja       ENUM('full','half','quarter','ramo') NOT NULL DEFAULT 'full',
    num_bunches     TINYINT UNSIGNED NOT NULL DEFAULT 0,
    peso_kg         DECIMAL(6,2),
    fecha_empaque   DATETIME,
    fecha_despacho  DATETIME,
    guia_aerea      VARCHAR(80),                -- Para exportaciones
    estado          ENUM('armando','lista','despachada') NOT NULL DEFAULT 'armando',
    usuario_id      INT UNSIGNED    NOT NULL,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_caja_orden   FOREIGN KEY (orden_id)   REFERENCES ordenes(id),
    CONSTRAINT fk_caja_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE TABLE caja_bunches (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    caja_id         INT UNSIGNED    NOT NULL,
    bunch_id        INT UNSIGNED    NOT NULL,
    CONSTRAINT fk_cb_caja  FOREIGN KEY (caja_id)  REFERENCES cajas(id),
    CONSTRAINT fk_cb_bunch FOREIGN KEY (bunch_id) REFERENCES bunches(id),
    UNIQUE KEY uq_caja_bunch (caja_id, bunch_id)
);

-- ============================================================
-- 9. AUDITORÍA GENERAL
-- ============================================================

CREATE TABLE auditoria (
    id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    usuario_id      INT UNSIGNED,
    finca_id        INT UNSIGNED,
    tabla           VARCHAR(80)     NOT NULL,
    registro_id     INT UNSIGNED    NOT NULL,
    accion          ENUM('INSERT','UPDATE','DELETE') NOT NULL,
    datos_antes     JSON,
    datos_despues   JSON,
    ip              VARCHAR(45),
    user_agent      VARCHAR(300),
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_aud_tabla    (tabla),
    INDEX idx_aud_usuario  (usuario_id),
    INDEX idx_aud_fecha    (created_at)
);

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================
-- 10. DATOS INICIALES (SEED)
-- ============================================================

-- Grados estándar
INSERT INTO grados (nombre, descripcion, orden) VALUES
('Fancy',    'Máxima calidad, botón grande, tallo grueso',      1),
('Select',   'Alta calidad, segunda categoría de exportación',   2),
('Standard', 'Calidad estándar de exportación',                  3),
('Export',   'Calidad exportación económica',                    4),
('National', 'Para mercado nacional',                            5);

-- Longitudes estándar
INSERT INTO longitudes (cms, etiqueta) VALUES
(40, '40cm'), (50, '50cm'), (60, '60cm'),
(70, '70cm'), (80, '80cm'), (90, '90cm'), (100, '100cm');

-- Variedades comunes (globales)
INSERT INTO variedades (nombre, nombre_comercial, tipo_flor, color_principal, dias_al_corte) VALUES
('Freedom',        'Freedom Red',      'rosa', 'Rojo',          65),
('Vendela',        'Vendela White',    'rosa', 'Blanco crema',  62),
('Explorer',       'Explorer',         'rosa', 'Naranja',       63),
('High & Magic',   'High & Magic',     'rosa', 'Rosa fucsia',   67),
('Mondial',        'Mondial',          'rosa', 'Blanco',        60),
('Classy',         'Classy',           'rosa', 'Rosa suave',    64),
('Nena',           'Nena',             'rosa', 'Rosa claro',    58),
('Forever Young',  'Forever Young',    'rosa', 'Rojo intenso',  66);
