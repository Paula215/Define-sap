-- Contadores y candados de las migraciones 0015 y 0016.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

select set_config('request.jwt.claims',
  json_build_object('sub', id, 'role', 'authenticated')::text, true)
from auth.users where email = 'recepcion@define.pe';
set local role authenticated;

insert into clientas (id, nombre) values ('00000000-0000-0000-0000-0000000000c1', 'Ana');

-- ---------------------------------------------------------------- paquetes --
insert into paquetes (id, clienta_id, nombre, sesiones_total)
values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c1', 'Dos', 2);
insert into paquete_consumos (id, paquete_id)
values ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b1');
select is((select sesiones_usadas || estado from paquetes), '1activo', 'usar una sesión la descuenta');
insert into paquete_consumos (paquete_id) values ('00000000-0000-0000-0000-0000000000b1');
select is((select sesiones_usadas || estado from paquetes), '2agotado', 'la última lo agota');
select throws_ok(
  $$insert into paquete_consumos (paquete_id) values ('00000000-0000-0000-0000-0000000000b1')$$,
  'El paquete ya no tiene sesiones disponibles');
delete from paquete_consumos where id = '00000000-0000-0000-0000-0000000000d1';
select is((select sesiones_usadas || estado from paquetes), '1activo', 'devolver la sesión lo reactiva');

update paquetes set vencimiento = current_date - 5;
select is((select estado from paquetes), 'vencido', 'el vencimiento manda');
select throws_like(
  $$insert into paquete_consumos (paquete_id) values ('00000000-0000-0000-0000-0000000000b1')$$,
  'El paquete venció el %');
select lives_ok(
  $$insert into paquete_consumos (paquete_id, fecha)
    values ('00000000-0000-0000-0000-0000000000b1', current_date - 6)$$,
  'se puede anotar tarde una sesión de antes del vencimiento');
select throws_ok($$delete from clientas$$, '23503', null, 'una clienta con paquetes no se elimina');

-- -------------------------------------------------------------- inventario --
insert into insumos (nombre, unidad, stock_minimo) values ('Agujas', 'caja', 2);
create temp table i as select id from insumos where nombre = 'Agujas';
select throws_ok($$insert into insumos (nombre, stock) values ('X', 5)$$, '42501', null,
  'el stock no se fija a mano al crear');
select throws_ok($$update insumos set stock = 99$$, '42501', null, 'ni al editar');
select throws_ok(
  $$insert into movimientos_insumo (insumo_id, tipo, cantidad) select id, 'entrada', 1 from i$$,
  '42501', null, 'ni con un movimiento suelto');
select is((select (registrar_movimiento(id, 'entrada', 10, 'compra', 'L1')).stock from i), 10.00, 'entrada');
select is((select (registrar_movimiento(id, 'salida', 3)).stock from i), 7.00, 'salida');
select throws_like($$select registrar_movimiento(id, 'salida', 8) from i$$, 'Solo quedan %');
select throws_ok($$select registrar_movimiento(id, 'entrada', -1) from i$$, 'La cantidad debe ser mayor a cero');
select is((select (registrar_movimiento(id, 'ajuste', 5, 'conteo')).stock from i), 5.00, 'ajuste al conteo');
select is(
  (select sum(case tipo when 'salida' then -cantidad else cantidad end) from movimientos_insumo),
  5.00, 'el historial cuadra con el stock');

-- --------------------------------------------------------- consentimientos --
insert into consentimientos (clienta_id, texto, firma_path)
values ('00000000-0000-0000-0000-0000000000c1', 'Acepto', 'c1/f.png');
select isnt((select usuario_id from consentimientos), null, 'guarda quién lo registró');
select throws_ok($$update consentimientos set texto = 'otro'$$, '42501', null, 'un firmado no se edita');
select throws_ok($$delete from consentimientos$$, '42501', null, 'ni se borra');

-- ------------------------------------------------------------- sin acceso --
-- Se desactiva sin sesión: nadie puede cambiarse 'activo' a sí mismo.
reset role;
select set_config('prueba.claims', current_setting('request.jwt.claims'), true);
select set_config('request.jwt.claims', '', true);
update perfiles set activo = false;
select set_config('request.jwt.claims', current_setting('prueba.claims'), true);
set local role authenticated;
select is((select count(*) from consentimientos), 0::bigint, 'un usuario inactivo no lee');
select throws_ok($$select registrar_movimiento('00000000-0000-0000-0000-0000000000e1', 'entrada', 1)$$,
  'No tiene permiso para mover el inventario');

select * from finish();
rollback;
