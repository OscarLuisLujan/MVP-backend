ALTER TABLE reservas ADD COLUMN IF NOT EXISTS qr_reembolso VARCHAR(255);
INSERT INTO contactos_soporte(tipo,valor,descripcion,activo) SELECT 'qr_pago','pendiente','Configurar QR bancario oficial',FALSE WHERE NOT EXISTS(SELECT 1 FROM contactos_soporte WHERE tipo='qr_pago');
