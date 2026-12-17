-- Reference data every environment needs: free plan, sports and strength exercises.
--
-- fit_sport and fit_sub_sport use the names of the Garmin FIT SDK for JavaScript (profile 21.223.0).
-- They are null when FIT has no code of its own for the sport.

-- A watch activity must match one sport at most.
create unique index sports_system_fit_key on public.sports (fit_sport, fit_sub_sport)
  where owner_user_id is null and fit_sport is not null;

-- Provisional quotas, pending real usage. They are data: changing them needs no code.
insert into public.plans (code, name, ai_monthly_quota_tokens, ai_monthly_quota_requests) values
  ('free', 'Gratis', 200000, 100);

insert into public.sports (slug, name_es, name_en, family, template, fit_sport, fit_sub_sport) values
  -- Running and walking
  ('running', 'Correr', 'Running', 'running', 'endurance', 'running', 'generic'),
  ('trail_running', 'Trail', 'Trail running', 'running', 'endurance', 'running', 'trail'),
  ('treadmill_running', 'Cinta de correr', 'Treadmill running', 'running', 'endurance', 'running', 'treadmill'),
  ('track_running', 'Atletismo en pista', 'Track running', 'running', 'endurance', 'running', 'track'),
  ('obstacle_race', 'Carrera de obstáculos', 'Obstacle race', 'running', 'endurance', 'running', 'obstacle'),
  ('walking', 'Caminar', 'Walking', 'running', 'endurance', 'walking', 'generic'),
  ('race_walking', 'Marcha atlética', 'Race walking', 'running', 'endurance', 'walking', 'speedWalking'),
  -- Water
  ('swimming', 'Natación', 'Swimming', 'water', 'endurance', 'swimming', 'lapSwimming'),
  ('open_water_swimming', 'Aguas abiertas', 'Open water swimming', 'water', 'endurance', 'swimming', 'openWater'),
  ('rowing', 'Remo', 'Rowing', 'water', 'endurance', 'rowing', 'generic'),
  ('indoor_rowing', 'Remo indoor', 'Indoor rowing', 'water', 'endurance', 'fitnessEquipment', 'indoorRowing'),
  ('kayaking', 'Kayak', 'Kayaking', 'water', 'endurance', 'kayaking', 'generic'),
  ('canoeing', 'Piragüismo', 'Canoeing', 'water', 'endurance', 'canoeing', 'generic'),
  ('stand_up_paddleboarding', 'Paddle surf', 'Stand-up paddleboarding', 'water', 'endurance', 'standUpPaddleboarding', 'generic'),
  ('surfing', 'Surf', 'Surfing', 'water', 'basic', 'surfing', 'generic'),
  ('windsurfing', 'Windsurf', 'Windsurfing', 'water', 'basic', 'windsurfing', 'generic'),
  ('kitesurfing', 'Kitesurf', 'Kitesurfing', 'water', 'basic', 'kitesurfing', 'generic'),
  ('sailing', 'Vela', 'Sailing', 'water', 'basic', 'sailing', 'generic'),
  ('diving', 'Buceo', 'Diving', 'water', 'basic', 'diving', 'generic'),
  ('water_polo', 'Waterpolo', 'Water polo', 'water', 'basic', null, null),
  -- Cycling
  ('cycling', 'Ciclismo', 'Cycling', 'cycling', 'endurance', 'cycling', 'generic'),
  ('road_cycling', 'Bici de carretera', 'Road cycling', 'cycling', 'endurance', 'cycling', 'road'),
  ('gravel_cycling', 'Gravel', 'Gravel cycling', 'cycling', 'endurance', 'cycling', 'gravelCycling'),
  ('mountain_biking', 'Bici de montaña (MTB)', 'Mountain biking', 'cycling', 'endurance', 'cycling', 'mountain'),
  ('indoor_cycling', 'Rodillo', 'Indoor cycling', 'cycling', 'endurance', 'cycling', 'indoorCycling'),
  ('spinning', 'Spinning', 'Spinning', 'cycling', 'blocks', 'cycling', 'spin'),
  ('cyclocross', 'Ciclocross', 'Cyclocross', 'cycling', 'endurance', 'cycling', 'cyclocross'),
  ('track_cycling', 'Ciclismo en pista', 'Track cycling', 'cycling', 'endurance', 'cycling', 'trackCycling'),
  ('bmx', 'BMX', 'BMX', 'cycling', 'basic', 'cycling', 'bmx'),
  ('e_biking', 'Bici eléctrica', 'E-biking', 'cycling', 'endurance', 'eBiking', 'generic'),
  -- Strength and conditioning
  ('strength_training', 'Gimnasio', 'Strength training', 'strength', 'strength', 'training', 'strengthTraining'),
  ('calisthenics', 'Calistenia', 'Calisthenics', 'strength', 'strength', null, null),
  ('weightlifting', 'Halterofilia', 'Weightlifting', 'strength', 'strength', null, null),
  ('powerlifting', 'Powerlifting', 'Powerlifting', 'strength', 'strength', null, null),
  ('crossfit', 'CrossFit', 'CrossFit', 'strength', 'blocks', null, null),
  ('hiit', 'HIIT', 'HIIT', 'strength', 'blocks', 'hiit', 'hiit'),
  ('cardio_class', 'Cardio y clases', 'Cardio class', 'strength', 'blocks', 'training', 'cardioTraining'),
  ('jump_rope', 'Comba', 'Jump rope', 'strength', 'blocks', 'jumpRope', 'generic'),
  -- Combat
  ('boxing', 'Boxeo', 'Boxing', 'combat', 'blocks', 'boxing', 'generic'),
  ('kickboxing', 'Kickboxing', 'Kickboxing', 'combat', 'blocks', null, null),
  ('muay_thai', 'Muay thai', 'Muay thai', 'combat', 'blocks', null, null),
  ('mixed_martial_arts', 'Artes marciales mixtas (MMA)', 'Mixed martial arts', 'combat', 'blocks', 'mixedMartialArts', 'generic'),
  ('brazilian_jiu_jitsu', 'Jiu-jitsu brasileño', 'Brazilian jiu-jitsu', 'combat', 'blocks', null, null),
  ('judo', 'Judo', 'Judo', 'combat', 'blocks', null, null),
  ('karate', 'Kárate', 'Karate', 'combat', 'blocks', null, null),
  ('taekwondo', 'Taekwondo', 'Taekwondo', 'combat', 'blocks', null, null),
  ('wrestling', 'Lucha', 'Wrestling', 'combat', 'blocks', null, null),
  ('fencing', 'Esgrima', 'Fencing', 'combat', 'blocks', null, null),
  -- Racket
  ('padel', 'Pádel', 'Padel', 'racket', 'basic', 'racket', 'padel'),
  ('tennis', 'Tenis', 'Tennis', 'racket', 'basic', 'tennis', 'generic'),
  ('badminton', 'Bádminton', 'Badminton', 'racket', 'basic', 'racket', 'badminton'),
  ('table_tennis', 'Tenis de mesa', 'Table tennis', 'racket', 'basic', 'racket', 'tableTennis'),
  ('squash', 'Squash', 'Squash', 'racket', 'basic', 'racket', 'squash'),
  ('pickleball', 'Pickleball', 'Pickleball', 'racket', 'basic', 'racket', 'pickleball'),
  ('frontenis', 'Frontenis', 'Frontenis', 'racket', 'basic', null, null),
  -- Team
  ('football', 'Fútbol', 'Football', 'team', 'basic', 'soccer', 'generic'),
  ('futsal', 'Fútbol sala', 'Futsal', 'team', 'basic', null, null),
  ('basketball', 'Baloncesto', 'Basketball', 'team', 'basic', 'basketball', 'generic'),
  ('volleyball', 'Vóley', 'Volleyball', 'team', 'basic', 'volleyball', 'generic'),
  ('beach_volleyball', 'Vóley playa', 'Beach volleyball', 'team', 'basic', null, null),
  ('handball', 'Balonmano', 'Handball', 'team', 'basic', null, null),
  ('rugby', 'Rugby', 'Rugby', 'team', 'basic', 'rugby', 'generic'),
  ('field_hockey', 'Hockey hierba', 'Field hockey', 'team', 'basic', 'hockey', 'field'),
  ('ice_hockey', 'Hockey hielo', 'Ice hockey', 'team', 'basic', 'hockey', 'ice'),
  ('baseball', 'Béisbol', 'Baseball', 'team', 'basic', 'baseball', 'generic'),
  ('american_football', 'Fútbol americano', 'American football', 'team', 'basic', 'americanFootball', 'generic'),
  -- Mind and body
  ('yoga', 'Yoga', 'Yoga', 'mind_body', 'basic', 'training', 'yoga'),
  ('pilates', 'Pilates', 'Pilates', 'mind_body', 'basic', 'fitnessEquipment', 'pilates'),
  ('mobility', 'Movilidad', 'Mobility', 'mind_body', 'blocks', 'mobility', 'generic'),
  ('stretching', 'Estiramientos', 'Stretching', 'mind_body', 'blocks', 'training', 'flexibilityTraining'),
  ('tai_chi', 'Taichí', 'Tai chi', 'mind_body', 'basic', null, null),
  ('dance', 'Baile', 'Dance', 'mind_body', 'basic', 'dance', 'generic'),
  -- Mountain and snow
  ('hiking', 'Senderismo', 'Hiking', 'mountain', 'endurance', 'hiking', 'generic'),
  ('mountaineering', 'Alpinismo', 'Mountaineering', 'mountain', 'endurance', 'mountaineering', 'generic'),
  ('rock_climbing', 'Escalada', 'Rock climbing', 'mountain', 'blocks', 'rockClimbing', 'generic'),
  ('indoor_climbing', 'Escalada en rocódromo', 'Indoor climbing', 'mountain', 'blocks', 'rockClimbing', 'indoorClimbing'),
  ('bouldering', 'Búlder', 'Bouldering', 'mountain', 'blocks', 'rockClimbing', 'bouldering'),
  ('alpine_skiing', 'Esquí alpino', 'Alpine skiing', 'mountain', 'basic', 'alpineSkiing', 'generic'),
  ('ski_touring', 'Esquí de montaña', 'Ski touring', 'mountain', 'endurance', 'alpineSkiing', 'backcountry'),
  ('cross_country_skiing', 'Esquí de fondo', 'Cross-country skiing', 'mountain', 'endurance', 'crossCountrySkiing', 'generic'),
  ('snowboarding', 'Snowboard', 'Snowboarding', 'mountain', 'basic', 'snowboarding', 'generic'),
  ('snowshoeing', 'Raquetas de nieve', 'Snowshoeing', 'mountain', 'endurance', 'snowshoeing', 'generic'),
  -- Other
  ('triathlon', 'Triatlón', 'Triathlon', 'other', 'blocks', 'multisport', 'triathlon'),
  ('duathlon', 'Duatlón', 'Duathlon', 'other', 'blocks', 'multisport', 'duathlon'),
  ('brick', 'Brick (bici + carrera)', 'Brick', 'other', 'blocks', 'multisport', 'brick'),
  ('golf', 'Golf', 'Golf', 'other', 'basic', 'golf', 'generic'),
  ('elliptical', 'Elíptica', 'Elliptical', 'other', 'endurance', 'fitnessEquipment', 'elliptical'),
  ('stair_climbing', 'Escaladora', 'Stair climbing', 'other', 'endurance', 'fitnessEquipment', 'stairClimbing'),
  ('inline_skating', 'Patinaje en línea', 'Inline skating', 'other', 'endurance', 'inlineSkating', 'generic'),
  ('ice_skating', 'Patinaje sobre hielo', 'Ice skating', 'other', 'basic', 'iceSkating', 'generic'),
  ('skateboarding', 'Skate', 'Skateboarding', 'other', 'basic', null, null),
  ('horseback_riding', 'Equitación', 'Horseback riding', 'other', 'basic', 'horsebackRiding', 'generic'),
  ('other', 'Otro deporte', 'Other', 'other', 'basic', 'generic', 'generic');

-- Optional fields of some sports (activities.extra).
update public.sports as s
set extra_fields = fields.definition::jsonb
from (values
  ('golf', '[{"key": "holes", "type": "int", "label_es": "Hoyos"}]'),
  ('boxing', '[{"key": "rounds", "type": "int", "label_es": "Asaltos"}]'),
  ('padel', '[{"key": "is_match", "type": "bool", "label_es": "Partido"}]'),
  ('tennis', '[{"key": "is_match", "type": "bool", "label_es": "Partido"}]'),
  ('football', '[{"key": "is_match", "type": "bool", "label_es": "Partido"}, {"key": "minutes_played", "type": "int", "label_es": "Minutos jugados"}]'),
  ('basketball', '[{"key": "is_match", "type": "bool", "label_es": "Partido"}, {"key": "minutes_played", "type": "int", "label_es": "Minutos jugados"}]')
) as fields (slug, definition)
where s.slug = fields.slug and s.owner_user_id is null;

insert into public.strength_exercises (slug, name_es, name_en, muscle_group) values
  ('back_squat', 'Sentadilla', 'Back squat', 'legs'),
  ('front_squat', 'Sentadilla frontal', 'Front squat', 'legs'),
  ('goblet_squat', 'Sentadilla goblet', 'Goblet squat', 'legs'),
  ('bulgarian_split_squat', 'Sentadilla búlgara', 'Bulgarian split squat', 'legs'),
  ('lunge', 'Zancadas', 'Lunge', 'legs'),
  ('leg_press', 'Prensa de piernas', 'Leg press', 'legs'),
  ('leg_extension', 'Extensión de cuádriceps', 'Leg extension', 'legs'),
  ('leg_curl', 'Curl femoral', 'Leg curl', 'legs'),
  ('step_up', 'Subida al cajón', 'Step-up', 'legs'),
  ('box_jump', 'Salto al cajón', 'Box jump', 'legs'),
  ('standing_calf_raise', 'Elevación de gemelos', 'Standing calf raise', 'calves'),
  ('seated_calf_raise', 'Elevación de sóleo sentado', 'Seated calf raise', 'calves'),
  ('deadlift', 'Peso muerto', 'Deadlift', 'posterior_chain'),
  ('romanian_deadlift', 'Peso muerto rumano', 'Romanian deadlift', 'posterior_chain'),
  ('hip_thrust', 'Hip thrust', 'Hip thrust', 'glutes'),
  ('glute_bridge', 'Puente de glúteos', 'Glute bridge', 'glutes'),
  ('kettlebell_swing', 'Swing con kettlebell', 'Kettlebell swing', 'posterior_chain'),
  ('back_extension', 'Extensión lumbar', 'Back extension', 'posterior_chain'),
  ('bench_press', 'Press de banca', 'Bench press', 'chest'),
  ('incline_bench_press', 'Press de banca inclinado', 'Incline bench press', 'chest'),
  ('dumbbell_bench_press', 'Press de banca con mancuernas', 'Dumbbell bench press', 'chest'),
  ('dumbbell_fly', 'Aperturas con mancuernas', 'Dumbbell fly', 'chest'),
  ('push_up', 'Flexiones', 'Push-up', 'chest'),
  ('dip', 'Fondos en paralelas', 'Dip', 'chest'),
  ('pull_up', 'Dominadas', 'Pull-up', 'back'),
  ('chin_up', 'Dominadas supinas', 'Chin-up', 'back'),
  ('lat_pulldown', 'Jalón al pecho', 'Lat pulldown', 'back'),
  ('barbell_row', 'Remo con barra', 'Barbell row', 'back'),
  ('dumbbell_row', 'Remo con mancuerna', 'Dumbbell row', 'back'),
  ('seated_cable_row', 'Remo en polea', 'Seated cable row', 'back'),
  ('face_pull', 'Face pull', 'Face pull', 'shoulders'),
  ('overhead_press', 'Press militar', 'Overhead press', 'shoulders'),
  ('dumbbell_shoulder_press', 'Press de hombros con mancuernas', 'Dumbbell shoulder press', 'shoulders'),
  ('lateral_raise', 'Elevaciones laterales', 'Lateral raise', 'shoulders'),
  ('biceps_curl', 'Curl de bíceps', 'Biceps curl', 'arms'),
  ('hammer_curl', 'Curl martillo', 'Hammer curl', 'arms'),
  ('triceps_pushdown', 'Extensión de tríceps en polea', 'Triceps pushdown', 'arms'),
  ('skull_crusher', 'Press francés', 'Skull crusher', 'arms'),
  ('plank', 'Plancha', 'Plank', 'core'),
  ('side_plank', 'Plancha lateral', 'Side plank', 'core'),
  ('crunch', 'Abdominales', 'Crunch', 'core'),
  ('hanging_leg_raise', 'Elevación de piernas colgado', 'Hanging leg raise', 'core'),
  ('russian_twist', 'Giros rusos', 'Russian twist', 'core'),
  ('dead_bug', 'Dead bug', 'Dead bug', 'core'),
  ('power_clean', 'Cargada de potencia', 'Power clean', 'full_body'),
  ('snatch', 'Arrancada', 'Snatch', 'full_body'),
  ('thruster', 'Thruster', 'Thruster', 'full_body'),
  ('burpee', 'Burpee', 'Burpee', 'full_body');
