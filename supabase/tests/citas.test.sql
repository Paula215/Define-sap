-- Recordatorios y marca de sincronización de las citas (0014).
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

-- Se trabaja como recepción, con RLS activo.
select set_config('request.jwt.claims',
  json_build_object('sub', id, 'role', 'authenticated')::text, true)
from auth.users where email = 'recepcion@define.pe';
set local role authenticated;

insert into clientas (id, nombre, apellido, telefono)
values ('00000000-0000-0000-0000-0000000000c1', 'Ana', 'Pérez', '987654321');

create function pg_temp.estados(p_cita uuid) returns text language sql as $$
  select string_agg(tipo || '=' || estado, ' ' order by tipo) from recordatorios where cita_id = p_cita
$$;
create function pg_temp.lima(p interval) returns timestamp language sql as $$
  select (now() + p) at time zone 'America/Lima'
$$;

-- Una cita a 3 días
insert into citas (id, clienta_id, clienta_nombre, fecha, hora)
values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c1', 'otro nombre',
        pg_temp.lima('3 days')::date, '10:00');
select is((select clienta_nombre from citas where id = '00000000-0000-0000-0000-0000000000a1'),
  'Ana Pérez', 'el nombre se copia de la ficha');
select is(pg_temp.estados('00000000-0000-0000-0000-0000000000a1'),
  '24h=pendiente 3h=pendiente confirmacion=pendiente', 'se programan los tres recordatorios');
select is(
  (select ((fecha + hora) at time zone 'America/Lima') - programado_para from recordatorios r
     join citas c on c.id = r.cita_id
    where tipo = '3h' and c.id = '00000000-0000-0000-0000-0000000000a1'),
  interval '3 hours', 'el de 3 h se calcula en hora de Lima');

-- A 10 horas no se programa el de 24 h; una pasada no tiene ninguno
insert into citas (id, clienta_nombre, fecha, hora)
values ('00000000-0000-0000-0000-0000000000a2', 'Sin ficha',
        pg_temp.lima('10 hours')::date, pg_temp.lima('10 hours')::time),
       ('00000000-0000-0000-0000-0000000000a3', 'Pasada', pg_temp.lima('-1 day')::date, '10:00');
select is(pg_temp.estados('00000000-0000-0000-0000-0000000000a2'),
  '3h=pendiente confirmacion=pendiente', 'no se programa el que ya pasó');
select is(pg_temp.estados('00000000-0000-0000-0000-0000000000a3'), null,
  'una cita pasada no genera recordatorios');
select throws_ok($$insert into citas (clienta_nombre, fecha, hora) values (' ', current_date, '10:00')$$,
  'Indica el nombre de la clienta');

-- Editar algo que no es el horario no reenvía ni resincroniza
reset role;
update recordatorios set estado = 'enviado'
 where tipo = 'confirmacion' and cita_id = '00000000-0000-0000-0000-0000000000a1';
update citas set gcal_estado = 'sincronizado' where id = '00000000-0000-0000-0000-0000000000a1';
set local role authenticated;
update citas set notas = 'x', estado = 'confirmada' where id = '00000000-0000-0000-0000-0000000000a1';
select is(pg_temp.estados('00000000-0000-0000-0000-0000000000a1'),
  '24h=pendiente 3h=pendiente confirmacion=enviado', 'confirmar no reenvía nada');
select is((select gcal_estado from citas where id = '00000000-0000-0000-0000-0000000000a1'),
  'sincronizado', 'confirmar no resincroniza');

-- Desactivar y reactivar no repite lo ya enviado
update citas set recordatorios_activos = false where id = '00000000-0000-0000-0000-0000000000a1';
select is(pg_temp.estados('00000000-0000-0000-0000-0000000000a1'),
  '24h=cancelado 3h=cancelado confirmacion=enviado', 'desactivar cancela los pendientes');
update citas set recordatorios_activos = true where id = '00000000-0000-0000-0000-0000000000a1';
select is(pg_temp.estados('00000000-0000-0000-0000-0000000000a1'),
  '24h=pendiente 3h=pendiente confirmacion=enviado', 'reactivar no repite la confirmación');

-- Mover la cita vuelve a avisar
update citas set hora = '16:00' where id = '00000000-0000-0000-0000-0000000000a1';
select is(pg_temp.estados('00000000-0000-0000-0000-0000000000a1'),
  '24h=pendiente 3h=pendiente confirmacion=pendiente', 'reprogramar vuelve a confirmar');
select is((select gcal_estado from citas where id = '00000000-0000-0000-0000-0000000000a1'),
  'pendiente', 'reprogramar resincroniza');

-- Cambiar a quién se avisa, sin mover la hora (0017). Cada caso parte de una
-- confirmación ya enviada.
insert into clientas (id, nombre, telefono) values
  ('00000000-0000-0000-0000-0000000000c2', 'Rosa', '911111111'),
  ('00000000-0000-0000-0000-0000000000c3', 'Hija de Rosa', '911111111');
insert into citas (id, clienta_nombre, clienta_telefono, fecha, hora)
values ('00000000-0000-0000-0000-0000000000b1', 'Rosa', '+51 911 111 111',
        pg_temp.lima('3 days')::date, '10:00');
create function pg_temp.tras(p_cambio text) returns text language plpgsql as $$
begin
  update recordatorios set estado = 'enviado'
   where tipo = 'confirmacion' and cita_id = '00000000-0000-0000-0000-0000000000b1';
  execute 'update citas set ' || p_cambio || $q$ where id = '00000000-0000-0000-0000-0000000000b1'$q$;
  return (select estado from recordatorios
           where tipo = 'confirmacion' and cita_id = '00000000-0000-0000-0000-0000000000b1');
end;
$$;
select is(pg_temp.tras($$clienta_id = '00000000-0000-0000-0000-0000000000c2', clienta_telefono = null$$),
  'enviado', 'crearle la ficha a la misma persona no repite la confirmación');
select is(pg_temp.tras($$clienta_id = '00000000-0000-0000-0000-0000000000c1'$$),
  'pendiente', 'otra clienta recibe su confirmación');
select is(pg_temp.tras($$clienta_id = '00000000-0000-0000-0000-0000000000c2'$$),
  'pendiente', 'y al volver a cambiarla, también');
select is(pg_temp.tras($$clienta_id = '00000000-0000-0000-0000-0000000000c3'$$),
  'pendiente', 'otra ficha con el mismo teléfono también se confirma');
select is(pg_temp.tras($$clienta_id = null, clienta_nombre = 'Rosa', clienta_telefono = '922222222'$$),
  'pendiente', 'corregir el celular reenvía la confirmación');

-- La cola solo la usa la Edge Function
select throws_ok('select * from tomar_recordatorios()', '42501', null, 'la app no puede tomar la cola');
reset role;
select is((select count(*) from tomar_recordatorios() where id in
    (select id from recordatorios where cita_id::text like '00000000-0000-0000-0000-0000000000a%')),
  2::bigint, 'entrega solo los que ya tocan');
select is((select count(*) from tomar_recordatorios()), 0::bigint, 'no los entrega dos veces');

-- Envío detenido: el de 24 h no sale cuando falta poco
update recordatorios set programado_para = now() - interval '1 hour', estado = 'pendiente', tipo = '24h'
 where tipo = 'confirmacion' and cita_id = '00000000-0000-0000-0000-0000000000a2';
update citas set gcal_error = null, fecha = pg_temp.lima('2 hours')::date, hora = pg_temp.lima('2 hours')::time
 where id = '00000000-0000-0000-0000-0000000000a2';
update recordatorios set estado = 'pendiente', programado_para = now() - interval '1 hour'
 where tipo = '24h' and cita_id = '00000000-0000-0000-0000-0000000000a2';
select is((select count(*) from tomar_recordatorios() where tipo = '24h'), 0::bigint,
  'no manda el de 24 h fuera de tiempo');

-- Cancelar
set local role authenticated;
update citas set estado = 'cancelada' where id = '00000000-0000-0000-0000-0000000000a1';
select is((select count(*) from recordatorios where estado in ('pendiente', 'fallido')
    and cita_id = '00000000-0000-0000-0000-0000000000a1'), 0::bigint, 'cancelar detiene los pendientes');
select is((select gcal_estado from citas where id = '00000000-0000-0000-0000-0000000000a1'),
  'pendiente', 'cancelar manda a borrar el evento');

-- Sin sesión no se ve nada
set local role anon;
select set_config('request.jwt.claims', '', true);
select is((select count(*) from citas), 0::bigint, 'sin sesión no se leen citas');
select is((select count(*) from recordatorios), 0::bigint, 'sin sesión no se leen recordatorios');

select * from finish();
rollback;
