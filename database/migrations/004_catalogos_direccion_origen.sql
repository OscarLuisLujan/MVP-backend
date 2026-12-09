-- ConectaComunidad: campos y restricciones finales para catálogo y programación.
-- En instalaciones existentes, los paquetes antiguos reciben un texto provisional
-- que la empresa podrá reemplazar al editar el paquete.

ALTER TABLE paquetes_turisticos
  ADD COLUMN IF NOT EXISTS direccion_origen VARCHAR(255);

UPDATE paquetes_turisticos
SET direccion_origen = 'Por definir'
WHERE direccion_origen IS NULL OR BTRIM(direccion_origen) = '';

ALTER TABLE paquetes_turisticos
  ALTER COLUMN direccion_origen SET NOT NULL;

ALTER TABLE pagos_reserva
  ADD COLUMN IF NOT EXISTS motivo_rechazo TEXT;

-- Evita duplicados por diferencias de mayúsculas o espacios.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM actividades
    GROUP BY LOWER(BTRIM(nombre))
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Hay actividades duplicadas por nombre. Unifique los registros de actividades antes de aplicar esta migración.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM servicios
    GROUP BY LOWER(BTRIM(nombre))
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Hay servicios duplicados por nombre. Unifique los registros de servicios antes de aplicar esta migración.';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_actividades_nombre_normalizado
  ON actividades (LOWER(BTRIM(nombre)));

CREATE UNIQUE INDEX IF NOT EXISTS uq_servicios_nombre_normalizado
  ON servicios (LOWER(BTRIM(nombre)));
