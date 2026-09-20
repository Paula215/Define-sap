-- ============================================================================
-- Datos iniciales: configuración del negocio y catálogo de servicios.
-- Idempotente: se puede reaplicar sin pisar precios ya editados por el estudio.
--
-- Nota: razón social, RUC y dirección quedan vacíos a propósito. Son datos
-- pendientes del negocio y se cargan desde la pantalla de Configuración.
-- ============================================================================

insert into public.config_negocio (fila_unica, serie_boleta, serie_interna)
values (true, 'B001', 'INT')
on conflict (fila_unica) do nothing;

insert into public.servicios (codigo, descripcion, tipo, precio) values
  ('01001', 'Depilación Piernas',                      'DEPILACIÓN',          80),
  ('01002', 'Depilación Axila',                        'DEPILACIÓN',          25),
  ('01003', 'Depilación Brasileña',                    'DEPILACIÓN',          70),
  ('01004', 'Depilación Bikini',                       'DEPILACIÓN',          35),
  ('01005', 'Depilación Brazos',                       'DEPILACIÓN',          60),
  ('01006', 'Depilación Facial',                       'DEPILACIÓN',          50),
  ('01007', 'Depilación Cejas',                        'DEPILACIÓN',          15),
  ('01008', 'Depilación Bozo',                         'DEPILACIÓN',          15),
  ('02001', 'Botox Baby',                              'BOTOX',              500),
  ('02002', 'Botox x Zona',                            'BOTOX',              380),
  ('02003', 'Botox Pack Completo Hombre',              'BOTOX',              800),
  ('02004', 'Botox Pack Completo Mujer',               'BOTOX',              600),
  ('03001', 'Plasma Rico en Plaquetas',                'PLASMA',             300),
  ('03002', 'Plasma Gel',                              'PLASMA',             300),
  ('04001', 'Peeling Químico Antiacné',                'PEELING',            180),
  ('04002', 'Peeling Químico Despigmentante',          'PEELING',            180),
  ('04003', 'Peeling Químico Rosácea',                 'PEELING',            180),
  ('04004', 'Peeling Químico Antienvejecimiento',      'PEELING',            180),
  ('04005', 'Peeling Antienvejecimiento PACK',         'PEELING',            459),
  ('05001', 'Facial Punta de Diamante',                'FACIAL',             120),
  ('05002', 'Facial Básico',                           'FACIAL',             100),
  ('05003', 'Facial Define',                           'FACIAL',              80),
  ('05004', 'Facial Hidra',                            'FACIAL',             150),
  ('06001', 'Pestañas 3D',                             'PESTAÑAS',           100),
  ('06002', 'Pestañas Mantenimiento',                  'PESTAÑAS',            50),
  ('06003', 'Pestañas Tiras',                          'PESTAÑAS',            35),
  ('06004', 'Pestañas Postizas',                       'PESTAÑAS',            45),
  ('06005', 'Pestañas Rizado',                         'PESTAÑAS',            70),
  ('06006', 'Pestañas Rizado + Tinturación',           'PESTAÑAS',           100),
  ('06007', 'Pestañas Lifting',                        'PESTAÑAS',            70),
  ('07001', 'Microblading',                            'MICROPIGMENTACIÓN',  350),
  ('07002', 'MicroShading Cejas',                      'MICROPIGMENTACIÓN',  280),
  ('07003', 'Delineado de Labios',                     'MICROPIGMENTACIÓN',  290),
  ('07004', 'Delineado de Párpados',                   'MICROPIGMENTACIÓN',  180),
  ('07005', 'Labios Full Color',                       'MICROPIGMENTACIÓN',  500),
  ('07006', 'Retoque',                                 'MICROPIGMENTACIÓN',  100),
  ('07007', 'Tricopigmentación',                       'MICROPIGMENTACIÓN',  500),
  ('08001', 'Cejas Corrección',                        'CEJAS',              200),
  ('08002', 'Cejas en Hombre',                         'CEJAS',              250),
  ('08003', 'Cejas Diseño con Henna',                  'CEJAS',               40),
  ('08004', 'Eliminación de Tatuajes (cejas)',         'CEJAS',              150),
  ('08005', 'Cejas Planchado',                         'CEJAS',               50),
  ('09001', 'Masaje Reflexología',                     'MASAJES',             40),
  ('09002', 'Masaje Piedras Calientes',                'MASAJES',             90),
  ('09003', 'Masaje Relajante',                        'MASAJES',             70),
  ('09004', 'Masaje Descontracturante',                'MASAJES',             70),
  ('09005', 'Masaje con Exfoliación Completa',         'MASAJES',            100),
  ('09006', 'Pack Engreíte',                           'MASAJES',            240),
  ('09007', 'Pack Premium',                            'MASAJES',            300),
  ('09008', 'Mesoterapia Hialurónico + Vit C',         'MASAJES',            100),
  ('09009', 'Mesoterapia Reductor',                    'MASAJES',            150),
  ('09010', 'Mesoterapia Reafirmante',                 'MASAJES',            150),
  ('09011', 'Carboxiterapia (sesión)',                 'MASAJES',             60),
  ('09012', 'Terapia Descontracturante',               'MASAJES',             40),
  ('09013', 'Terapia Define',                          'MASAJES',             80),
  ('10000', 'Ácido Hialurónico',                       'ÁCIDO HIALURÓNICO',  800),
  ('10002', 'Enzimas',                                 'ENZIMAS',            180),
  ('10004', 'Vitamina C intravenosa',                  'INTRAVENOSAS',       150),
  ('10005', 'Coctel de Vida intravenosa',              'INTRAVENOSAS',       240),
  ('10006', 'Coctel Antiage intravenosa',              'INTRAVENOSAS',       240)
on conflict (codigo) do nothing;
