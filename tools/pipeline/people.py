"""Fighter definitions (body shape, photo, outfit)."""

PEOPLE = {
    'alejandro': dict(
        display='ALEJANDRO', photo='alejandro_foto4.jpg', brow_boost=1.5, brow_width=1.25, brow_strokes=1.0, brow_color=(0.03, 0.027, 0.025),
        # height swapped with Rafa at the user's request (1.673 m; was 1.737 m)
        body=dict(gender=1, age=0.655, muscle=0.72, weight=0.42, height=0.4126, proportions=0.75, caucasian=1, african=0, asian=0),
        # arms: the base mesh's upper arm is shorter than the forearm; lengthened so the elbow sits at the waist and
        # the hanging fingertips reach mid-thigh (0.377 x stature)
        mods={'stomach/stomach-pregnant': -0.25, 'torso/torso-scale-horiz': 0.1, 'measure/measure-upperarm-length': 0.7},
        skin='young_lightskinned_male_diffuse3', eyes='brownlight', hair=None, scalp='buzz', hair_color=(0.05, 0.046, 0.043), hair_grey=0.3, hair_color_auto=False,
        hair_cards=dict(comb='topknot', atlas='hair_cards_s.png', width=0.12, n=4600, knot_el=38, bun_r=0.2, bun_cards=210, tail_cards=9, tail_len=0.32, tail_spread=0.1, band_az=60, crown_el=48,
                        layers=[(4600, 0.012, 0.25), (2400, 0.03, 0.45)],
                        hairline=dict(front=20, temple=30, side=18, back=-38)),
        glasses=dict(style='nylor', color=(0.05, 0.05, 0.055), rim=0.0017, lw=0.92, lh=0.42, half=0.54),
        outfit='alejandro', depth_scale=0.45, shoes=('shoes05', 'grey_white'), shoes_nb='court_white',
        beard=0.75, beard_color=(58, 55, 52), scalp_density=0.9, scalp_color=(38, 34, 31),
        beard_strand_color=(30, 26, 24), beard_grey=0.32, beard_grey_color=(178, 174, 168), beard_len=0.0026, beard_layers=6, beard_goatee=0.85, beard_over_photo=0.5, beard_shadow=0.8,
        # (the goatee and the moustache darker than the stubble, in the photo's own salt-and-pepper colour)
        goatee_dark=0.3, beard_photo_chroma=0.8, beard_salt=0.38, beard_stroke=(4, 8), beard_salt_core=0.12,
        hairline=dict(front=20, temple=30, side=18, back=-38),
        body_hair=dict(chest=0.8, arms=0.16, legs=0.45), body_hair_color=(45, 38, 34),
        tattoos=[dict(kind='laurel', side='R', at=0.72, size=0.62, facing=(0.3, 0, 1)),
                 dict(kind='face', side='R', at=1.35, size=0.5, facing=(0.2, 0, 1)),
                 dict(kind='1980', side='L', at=0.78, size=0.5, aspect=1.4, facing=(-0.3, 0, 1))],
    ),
    'arnau': dict(
        display='ARNAU', photo='arnau_foto3.jpg', brow_boost=0.3,
        body=dict(gender=1, age=0.34, muscle=0.45, weight=0.72, height=0.72, proportions=0.5, caucasian=1, african=0, asian=0),
        mods={'measure/measure-upperarm-length': 0.58},
        skin='young_lightskinned_male_diffuse', eyes='brownlight', hair='short02', hair_color=(0.2, 0.12, 0.07), scalp=None,
        hair_cards=dict(comb='fringe', atlas='hair_cards_s.png', length=(0.8, 0.42, 0.5), width=0.1, n=3400, lift=0.15, gravity=0.2, stop_brows=True, side_lift=0.48,
                        hairline=dict(front=2, temple=0, side=12, back=-44)),
        glasses=dict(style='thick', color=(0.02, 0.02, 0.02), rim=0.0055),
        outfit='arnau', depth_scale=0.45, shoes=('shoes05', 'black'),
        beard=0.45, beard_color=(52, 38, 28), scalp_density=1.0, scalp_color=(48, 32, 22), scalp_shadow=0.8,
        beard_strand_color=(58, 40, 28), beard_grey=0.0, beard_len=0.0015, beard_layers=5,
    ),
    'aleix': dict(
        display='ALEIX', photo='aleix_10.jpg', brow_boost=2.0, brow_width=1.2, brow_strokes=1.0, brow_color=(0.03, 0.022, 0.017),
        # 43 years old, 1.72 m, an ordinary build (the face long, the nose long and straight, blue-grey eyes)
        body=dict(gender=1, age=0.638, muscle=0.5, weight=0.52, height=0.48, proportions=0.6, caucasian=1, african=0, asian=0),
        mods={'measure/measure-upperarm-length': 0.65},
        # (after the photo fit: the lower face a little fuller and the jaw wider, the chin shorter, as his beard frames it)
        # (and the upper lids a little heavier: his eyes look out from under them, not wide open)
        post_mods={'cheek/l-cheek-volume': 0.2, 'cheek/r-cheek-volume': 0.2, 'chin/chin-height': -0.2,
                   'eyes/l-eye-eyefold-down': 0.5, 'eyes/r-eye-eyefold-down': 0.5, 'eyes/l-eye-height2': -0.2, 'eyes/r-eye-height2': -0.2,
                   'eyes/l-eye-scale': -0.25, 'eyes/r-eye-scale': -0.25, 'eyebrows/eyebrows-trans-forward': 0.3,
                   'ears/l-ear-wing-decr': 0.6, 'ears/r-ear-wing-decr': 0.6,
                   'mouth/mouth-scale-horiz': -0.3, 'mouth/mouth-angles': 0.25, 'mouth/mouth-trans': 0.25, 'mouth/mouth-upperlip-volume-decr': 0.1, 'mouth/mouth-lowerlip-volume-decr': 0.1,
                   'nose/nose-scale-depth-incr': 0.5, 'nose/nose-point-width-incr': 0.2},
        fit_lam=0.0015, delight=0.3, smooth_chin=12,
        skin='middleage_lightskinned_male_diffuse', eyes='blue', eye_hue=208, eye_sat=0.55, eye_val=0.8, eye_sclera=0.88, hair=None, scalp=None, skin_tint=(5, 3), lum=4,
        hair_color=(0.026, 0.018, 0.013), hair_grey=0.0, hair_grey_color=[0.16, 0.14, 0.12], hair_color_auto=False,
        # dark brown, medium length: parted on his left and swept over the top to his right with some volume, a fringe
        # falling over the right of his forehead, over the tops of the ears, down to the nape
        hair_cards=dict(comb='sidepart', part_az=38, fringe=0.7, fringe_stop=0.45, top_az=60, side_back=1.6, sweep_back=1.2, part_side=(0.6, -0.4, -1.0), stop_jitter=(-0.08, 0.32), atlas='hair_cards_s.png', length=(0.62, 0.2, 0.28), side_el=42, width=0.13, n=6400, lift=0.15, gravity=0.28, baby=140,
                        side_lift=0.26, layers=[(3600, 0.85, 0.02, 0.35, 1.0), (2800, 1.0, 0.045, 0.55, 1.0), (1400, 1.04, 0.07, 0.78, 0.9)],
                        hairline=dict(front=12, temple=5, side=13, back=-44)),
        hairline=dict(front=12, temple=5, side=13, back=-44),
        # thin metal glasses, rimless at the bottom
        glasses=dict(style='nylor', color=(0.17, 0.19, 0.26), rim=0.0013),
        outfit='aleix', depth_scale=0.45, neutral_mouth=True, mouth_from_base=False, shoes=('shoes05', 'black'),
        body_hair=dict(legs=0.6, arms=0.45), body_hair_color=(48, 38, 30),
        scalp_density=1.0, scalp_color=(42, 32, 24), scalp_shadow=0.8,
        # a short beard of a few days: darker on the moustache and the chin (a goatee shadow), lighter on the cheeks,
        # brown with a little grey
        beard=1.0, beard_extent=1.0, beard_cheek=-0.12, beard_fade=0.12, beard_rise=0.55, beard_color=(33, 26, 21), beard_shadow=1.6, beard_over_photo=0.15, beard_photo_chroma=0.9, goatee_dark=0.65, beard_shell_rough=0.85, beard_rough_gain=1.8, beard_goatee=1.0, beard_lip_clear=0.24,
        beard_strand_color=(26, 20, 16), beard_grey=0.1, beard_grey_color=(150, 140, 130), beard_len=0.0055, beard_layers=10,
    ),
    'camilo': dict(
        display='CAMILO', photo='camilo_foto2.jpg',
        # more muscular at the user's request (2026-09-26; was muscle 0.66, weight 0.4, no muscle modifiers)
        body=dict(gender=1, age=0.515, muscle=0.9, weight=0.47, height=0.5, proportions=0.55, caucasian=1, african=0, asian=0),
        mods={'neck/neck-scale-horiz': 0.5, 'neck/neck-scale-depth': 0.25, 'head/head-scale-vert': 0.35, 'head/head-scale-horiz': 0.2, 'head/head-scale-depth': 0.15,
              'measure/measure-upperarm-length': 0.4,
              'torso/torso-muscle-pectoral': 0.7, 'torso/torso-muscle-dorsi': 0.55, 'torso/torso-vshape': 0.4,
              'armslegs/l-upperarm-muscle': 0.85, 'armslegs/r-upperarm-muscle': 0.85, 'armslegs/l-upperarm-shoulder-muscle': 0.7, 'armslegs/r-upperarm-shoulder-muscle': 0.7,
              'armslegs/l-lowerarm-muscle': 0.6, 'armslegs/r-lowerarm-muscle': 0.6, 'armslegs/l-upperleg-muscle': 0.4, 'armslegs/r-upperleg-muscle': 0.4,
              'armslegs/l-lowerleg-muscle': 0.3, 'armslegs/r-lowerleg-muscle': 0.3},
        skin='young_lightskinned_male_diffuse2', eyes='brownlight', hair='short04', hair_color=(0.05, 0.035, 0.025), scalp=None,
        hair_cards=dict(comb='back', atlas='hair_cards_s.png', length=(0.45, 0.16, 0.2), width=0.09, n=3400, lift=0.055, gravity=0.02, no_face=True, side_lift=0.3, part=-0.15, quiff=0.08,
                        hairline=dict(front=4, temple=2, side=14, back=-42)),
        glasses=None,
        outfit='camilo', depth_scale=0.45, neutral_mouth=True, mouth_from_base=True, shoes=('shoes05', 'redstripes'),
        post_mods={'mouth/mouth-laugh-lines': -0.4},
        mouth_scale=(1.35, 1.3), mouth_feather=0.04, desmile=0.75, delight=0.7, lum=-50, despecular=1.0, flash=0.45, chroma_keep=0.36, brow_boost=0.85, brow_width=1.2, brow_strokes=0.7, brow_color=(0.03, 0.022, 0.016),
        flatten=dict(hl=1.0, sh=0.8, sigma=30),
        body_hair=dict(legs=0.4, arms=0.3), body_hair_color=(30, 24, 20),
        beard=0.08, beard_color=(40, 32, 28), scalp_density=1.0, scalp_color=(20, 16, 14), scalp_shadow=0.8,
    ),
    'rafa': dict(
        display='RAFA', photo='rafa_foto4.jpg', wb=0.62, beard_over_photo=0.45, beard_extent=1.1, brow_boost=1.3, brow_width=1.25, brow_strokes=1.0, brow_color=(0.022, 0.02, 0.019),
        # height swapped with Alejandro at the user's request (1.737 m; was 1.673 m)
        body=dict(gender=1, age=0.72, muscle=0.45, weight=0.98, height=0.5039, proportions=0.4, caucasian=1, african=0, asian=0),
        mods={'stomach/stomach-pregnant': 0.45, 'neck/neck-scale-horiz': 0.45, 'neck/neck-double': 0.7, 'head/head-fat': 0.7, 'measure/measure-upperarm-length': 0.72,
              'cheek/l-cheek-volume': 0.5, 'cheek/r-cheek-volume': 0.5},
        skin='middleage_lightskinned_male_diffuse', eyes='brownlight', hair='short01', hair_color=(0.035, 0.032, 0.03), hair_grey=0.035, hair_grey_color=[0.14, 0.138, 0.135], hair_color_auto=False, scalp=None,
        hair_cards=dict(comb='curly', length=(0.42, 0.22, 0.26), width=0.11, n=3800, lift=0.12, gravity=0.0, atlas='hair_cards_curly_s.png', no_face=True,
                        hairline=dict(front=11, temple=7, side=14, back=-42)),
        glasses=dict(style='thick', color=(0.1, 0.07, 0.1), rim=0.0036, lw=0.88, lh=0.46, half=0.51),
        outfit='rafa', depth_scale=0.45, neutral_mouth=True, mouth_from_base=False, shoes=('shoes06', 'neon'), shoes_nb='freshfoam_lime',
        body_hair=dict(legs=0.7, arms=0.6), body_hair_color=(50, 46, 44),
        beard=0.7, beard_color=(58, 53, 50), scalp_density=1.0, scalp_color=(45, 42, 40), scalp_shadow=0.8, beard_shadow=0.7,
        beard_strand_color=(34, 29, 26), beard_grey=0.42, beard_len=0.0032, beard_layers=7,
        # (his short beard is salt-and-pepper in his recent photos, whitest on the chin)
        beard_salt=0.26, beard_stroke=(4, 8), beard_grey_color=(182, 178, 172), beard_grey_chin=0.6,
    ),
    'dani': dict(
        display='DANI', photo='dani2.jpg', brow_boost=1.4, brow_width=1.25, brow_strokes=1.0, brow_color=(0.026, 0.021, 0.018),
        # (dani2 is a dim, soft selfie: sharpened before the projection, and less of its shading taken out)
        photo_sharpen=(0.9, 0.07), delight=0.45,
        # tanned (the indoor selfie reads grey)
        skin_tint=(3, 8), lum=-4,
        # 60 years old, slim runner, 1.76 m (height tuned by measuring the build)
        body=dict(gender=1, age=0.77, muscle=0.52, weight=0.27, height=0.52, proportions=0.6, caucasian=1, african=0, asian=0),
        mods={'stomach/stomach-pregnant': -0.35, 'measure/measure-upperarm-length': 0.62},
        skin='middleage_lightskinned_male_diffuse', eyes='brownlight', hair=None, hair_color=(0.03, 0.024, 0.02), hair_grey=0.06,
        hair_grey_color=[0.12, 0.115, 0.11], hair_color_auto=False, scalp=None,
        # thick dark wavy curls with volume on top, over the tops of the ears and down to the nape
        # (a ragged fringe and slightly receding temples: an even cut line read as a helmet)
        hair_cards=dict(comb='curly', curl=0.45, length=(0.58, 0.4, 0.5), width=0.11, n=5200, lift=0.15, gravity=0.16,
                        atlas='hair_cards_curly_s.png', no_face=True, side_lift=0.6, face_jitter=0.4,
                        hairline=dict(front=11, temple=9, side=14, back=-46)),
        glasses=None,
        outfit='dani', depth_scale=0.45, neutral_mouth=True, mouth_from_base=True, shoes=('shoes05', 'grey_blue'),
        body_hair=dict(legs=0.6, arms=0.45), body_hair_color=(42, 36, 32),
        scalp_density=1.0, scalp_color=(36, 30, 26), scalp_shadow=0.8,
        # a short full salt-and-pepper beard: dark (almost black) hairs with silver ones on the moustache and cheeks, a
        # whiter chin (the share of grey strands is a map, not one value), over a dark shadow
        # (fuller and darker at the user's request, twice: denser, longer, further down the neck; then "too high, it
        # almost reaches his eyes": the edge on the cheeks stays below the cheekbones and climbs gently to the sideburns)
        # (the shadow under the strands is the beard's own dark mass: with the skin showing through, white strands over
        # it read as frost)
        beard=1.0, beard_extent=1.45, beard_cheek=-0.08, beard_fade=0.1, beard_rise=0.6, beard_color=(60, 55, 52), beard_shadow=1.9, beard_over_photo=0.9, beard_salt=0.2, beard_stroke=(5, 10),
        beard_strand_color=(30, 26, 24), beard_grey_color=(176, 172, 166), beard_grey=0.18, beard_grey_chin=0.6, beard_len=0.009, beard_layers=9,
        lip_lum=-14, lip_chroma=1.7,
    ),
    'zapponi': dict(
        display='ZAPPONI', photo='zapponi_foto1.jpg', brow_boost=1.3, brow_width=1.25, brow_strokes=1.0, brow_color=(0.022, 0.019, 0.017),
        # (a small face in the photo, ~130 px between the eyes: sharpened before the projection)
        photo_sharpen=(0.6, 0.07),
        body=dict(gender=1, age=0.63, muscle=0.75, weight=0.96, height=0.55, proportions=0.5, caucasian=1, african=0, asian=0),
        mods={'stomach/stomach-pregnant': 0.3, 'neck/neck-scale-horiz': 0.4, 'head/head-scale-vert': 0.2, 'head/head-scale-horiz': 0.08, 'measure/measure-upperarm-length': 0.68},
        skin='middleage_lightskinned_male_diffuse', eyes='brownlight', hair=None, scalp='bald',
        glasses=dict(style='thick', color=(0.035, 0.035, 0.04), rim=0.0032, lw=1.0, lh=0.52, half=0.6),
        outfit='zapponi', depth_scale=0.45, neutral_mouth=True, mouth_from_base=True, shoes=('shoes06', 'grey'), shoes_nb='574_grey',
        # (after the fit: a rounder, fuller face, as wide as in his photos; the fit to a smiling photo left it 8 % narrow)
        post_mods={'mouth/mouth-laugh-lines': -0.3, 'head/head-fat': 0.45, 'cheek/l-cheek-volume': 0.3, 'cheek/r-cheek-volume': 0.3},
        mouth_scale=(1.35, 1.3), mouth_feather=0.04, desmile=0.7, delight=0.8, flash=0.5, wb=0.2, lum=-14,
        beard_over_photo=0.35, beard_goatee=0.85, beard_extent=0.7, beard_shadow=0.5, beard_lip_clear=0.22, lip_lum=-8, lip_chroma=1.5,
        body_hair=dict(legs=0.8, arms=0.8), body_hair_color=(35, 30, 28),
        beard=1.0, beard_color=(30, 24, 22), scalp_density=0.25, scalp_color=(60, 52, 48), scalp_shadow=0.15, scalp_rough=0.3,
        beard_strand_color=(34, 28, 26), beard_grey=0.08, beard_len=0.003, beard_layers=7,
        # (his goatee and moustache are black and clear-cut)
        goatee_dark=0.55, beard_photo_chroma=0.7,
    ),
    'noemi': dict(
        display='NOEMÍ', photo='noemi.jpg', brow_boost=0.75, brow_width=0.95, brow_strokes=0.6, brow_color=(0.055, 0.033, 0.02),
        # 49 years old, 1.68 m (height tuned by measuring the build), soft and curvy
        body=dict(gender=0, age=0.685, muscle=0.4, weight=0.85, height=0.5601, proportions=0.5, caucasian=1, african=0, asian=0),
        mods={'measure/measure-upperarm-length': 0.6, 'stomach/stomach-pregnant': 0.25, 'hip/hip-scale-horiz': 0.15,
              'buttocks/buttocks-volume': 0.15, 'neck/neck-double': 0.35},
        skin='middleage_lightskinned_female_diffuse', eyes='brownlight', hair=None, scalp=None,
        # warm mid brown with golden ends (a share of the strands carries the lighter colour)
        # (measured against noemi.jpg: her hair reads ~30% lighter and more golden than the first build)
        hair_color=(0.24, 0.135, 0.058), hair_grey=0.36, hair_grey_color=[0.5, 0.33, 0.17], hair_color_auto=False,
        # curly bob: parted on her left, swept over the top to her right, down past the ears to about the chin
        hair_cards=dict(comb='bob', part_az=32, sweep=80, spread=1.06, back_spread=0.92, end_dy=0.02, back_dy=0.28, face_clear=56,
                        curl=0.095, pitch=0.46, width=0.16, seg=0.14, atlas='hair_cards_curly_r.png', baby=0,
                        layers=[(1500, 0.86, 0.025, 0.42, 0.12, 0.6), (1700, 1.0, 0.05, 0.62, 0.24, 1.0), (1100, 1.05, 0.075, 0.82, 0.33, 1.3)],
                        crown_layers=[(900, 0.9, 0.04, 0.62, 0.14, 1.1)], top_lift=0.05, front_rise=10, edge_curls=120, edge_fall=0.35, edge_drop=6,
                        # (her forehead is high: the hair's edge sits ~3 cm above the forehead landmark, lower at her
                        # right temple where the swept hair comes down; a card hangs half its width below its root)
                        hairline=dict(front=28, temple=22, tilt=-4, side=16, back=-40)),
        hairline=dict(front=20, temple=15, side=14, back=-40),
        glasses=None,
        outfit='noemi', depth_scale=0.45, neutral_mouth=True, mouth_from_base=False, desmile=0.3, shoes=('shoes05', 'grey_white'),
        scalp_density=1.0, scalp_color=(100, 74, 50), scalp_shadow=0.85,
    ),
    'olsi': dict(
        display='OLSI', photo='olsi_01.jpg', brow_boost=0.9, brow_width=0.95, brow_strokes=0.55, brow_color=(0.025, 0.018, 0.014),
        # 40 years old, 1.70 m, a full, sturdy figure; a round face with full cheeks, green-hazel eyes, freckles
        body=dict(gender=0, age=0.615, muscle=0.45, weight=0.92, height=0.5735, proportions=0.5, caucasian=1, african=0, asian=0),
        mods={'measure/measure-upperarm-length': 0.6, 'stomach/stomach-pregnant': 0.3, 'hip/hip-scale-horiz': 0.12,
              'buttocks/buttocks-volume': 0.1, 'neck/neck-double': 0.3, 'neck/neck-scale-horiz': -0.05,
             # (her neck is slimmer from front to back than MakeHuman's at her weight: olsi_02.jpg, the profile)
             'neck/neck-scale-depth': -0.4, 'neck/neck-back-scale-depth': -0.25},
        # (measured against olsi_01.jpg, MediaPipe ratios over the pupils' distance: the mouth low with a long philtrum
        # and a thin upper lip, the eyes a little big and open, the brows low; her glasses make her eyes look a little
        # smaller in the photo, so only half of that. Her chin is small and soft, a little behind her lower lip
        # (olsi_02.jpg, the profile): the front photo's chin point is the bottom of her double chin, not a longer chin)
        post_mods={'chin/chin-prominent': -0.4, 'chin/chin-prognathism': -0.2, 'mouth/mouth-trans': 0.25, 'mouth/mouth-upperlip-height': 0.8,
                   'mouth/mouth-upperlip-volume': 0.3, 'mouth/mouth-lowerlip-height': -0.35, 'mouth/mouth-scale-horiz': -0.25,
                   'eyes/l-eye-scale': -0.15, 'eyes/r-eye-scale': -0.15, 'eyes/l-eye-height2': -0.35, 'eyes/r-eye-height2': -0.35,
                   'eyes/l-eye-eyefold-down': 0.3, 'eyes/r-eye-eyefold-down': 0.3, 'eyebrows/eyebrows-trans': 1.0, 'forehead/forehead-temple': 0.5,
                   # (her nose is longer and stands further out, its tip rounded: olsi_02.jpg)
                   'nose/nose-scale-depth': 0.45, 'nose/nose-scale-vert': 0.2, 'nose/nose-point-width': 0.15,
                   # (and the bridge between her eyes deeper: her glasses sit 1.7 cm in front of her eyes, over it)
                   'nose/nose-greek': -0.5},
        fit_lam=0.0015, delight=0.3, lens_fix_noseg=True,
        skin='middleage_lightskinned_female_diffuse', eyes='bluegreen', eye_hue=88, eye_sat=0.55, eye_val=0.75, eye_sclera=0.9,
        hair=None, scalp=None,
        # dark brown with auburn ends (a share of the strands carries the warmer colour)
        hair_color=(0.032, 0.019, 0.013), hair_grey=0.3, hair_grey_color=[0.11, 0.05, 0.026], hair_color_auto=False,
        # all of it pulled back into a big, messy bun high on the back of the crown, a few ends sticking out of it
        hair_cards=dict(comb='topknot', atlas='hair_cards_s.png', width=0.14, n=4200, knot_el=56, bun_r=0.4, bun_cards=380,
                        tail_cards=14, tail_len=0.26, tail_spread=0.55, band_az=180, crown_el=95, knot_stop=0.34,
                        layers=[(4200, 0.012, 0.25), (1800, 0.03, 0.45)],
                        hairline=dict(front=22, temple=15, side=14, back=-40)),
        hairline=dict(front=22, temple=15, side=14, back=-40),
        # thick matte black acetate frames (js/fx/accessories.js acetate; measured on olsi_01.jpg over her pupils'
        # distance: each lens 1.0 wide and 0.71 tall, the gap over the nose 0.34, the frame's middle 0.145 under the
        # pupils, the rim 0.065 thick, the top bar a little more)
        glasses=dict(style='acetate', color=(0.018, 0.018, 0.02), rim=0.0036, temple=0.0085, lw=1.05, lh=0.64, half=0.62, dy=-0.007),
        # a labret stud under her lower lip, a small silver hoop in her right ear and a stud in her left (jewelry.py)
        jewelry=dict(labret=True, right='hoop', left='stud'),
        outfit='olsi', depth_scale=0.45, neutral_mouth=True, mouth_from_base=False, shoes=('shoes05', 'grey_white'),
        scalp_density=1.0, scalp_color=(40, 28, 22), scalp_shadow=0.85,
    ),
}
