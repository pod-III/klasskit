/* ==========================================================================
   ROOMFORGE — CATALOG, PRESETS & DESIGN DATA
   KlassKit Printable & Interactive 2D Floor Plan Studio
   ========================================================================== */
(function () {
  'use strict';

  const CONSTANTS = {
    PX_PER_METER: 60,
    WALL_THICKNESS: 14,
    SNAP_METERS: 0.25,
    M_TO_FT: 3.28084,
    SQM_TO_SQFT: 10.7639,
    STORAGE_KEY: 'klasskit_room_forge_v1',
    MODE_KEY: 'kk_room_forge_mode',
    MAX_HISTORY: 35,
  };

  const ITEM_SWATCHES = [
    '#7c9eb2', '#c87d55', '#5f8f72', '#d4a373', '#9d8189',
    '#4a5568', '#e07a5f', '#3d5a80', '#81b29a', '#f2cc8f',
    '#b5838d', '#e5e7eb', '#d1d5db', '#94a3b8', '#f8fafc', '#1e293b',
  ];

  const WALL_SWATCHES = [
    { id: 'slate', color: '#1e293b', label: 'Slate Dark' },
    { id: 'plaster', color: '#8d7b68', label: 'Warm Plaster' },
    { id: 'cream', color: '#9aa591', label: 'Soft Sage Grey' },
    { id: 'sage', color: '#4d6b53', label: 'Pale Sage' },
    { id: 'brick', color: '#8b453c', label: 'Brick Red' },
    { id: 'bpwhite', color: '#475569', label: 'Blueprint Slate' },
  ];

  const PRESET_CATS = ['All', 'House', 'Education', 'Work', 'Special'];
  const CATALOG_CATS = ['All', 'Seating', 'Beds', 'Tables', 'Kitchen', 'Bath', 'Storage', 'Specialty', 'Rugs', 'Decor'];

  // Distinct top-down architectural furniture items (86 items)
  const CATALOG = [
    // Seating (10)
    { type: 'sofa3', name: '3-Seat Sofa', cat: 'Seating', w: 2.2, h: 0.9, color: '#5f8f72', draw: 'sofa' },
    { type: 'sectional', name: 'L-Sectional', cat: 'Seating', w: 2.6, h: 1.8, color: '#7c9eb2', draw: 'sectional' },
    { type: 'armchair', name: 'Armchair', cat: 'Seating', w: 0.9, h: 0.85, color: '#e07a5f', draw: 'armchair' },
    { type: 'beanbag', name: 'Beanbag', cat: 'Seating', w: 0.85, h: 0.85, color: '#f2cc8f', draw: 'beanbag' },
    { type: 'dining_chair', name: 'Dining Chair', cat: 'Seating', w: 0.48, h: 0.48, color: '#c87d55', draw: 'chair' },
    { type: 'office_chair', name: 'Swivel Chair', cat: 'Seating', w: 0.62, h: 0.62, color: '#3d5a80', draw: 'swivel' },
    { type: 'bar_stool', name: 'Bar Stool', cat: 'Seating', w: 0.4, h: 0.4, color: '#c87d55', draw: 'stool' },
    { type: 'bench', name: 'Wood Bench', cat: 'Seating', w: 1.5, h: 0.45, color: '#d4a373', draw: 'bench' },
    { type: 'booth_seat', name: 'Booth Seat', cat: 'Seating', w: 1.2, h: 0.65, color: '#8b453c', draw: 'booth' },
    { type: 'rocking_chair', name: 'Rocking Chair', cat: 'Seating', w: 0.75, h: 0.9, color: '#b5838d', draw: 'rocking' },

    // Beds & Sleep (6)
    { type: 'king_bed', name: 'King Bed', cat: 'Beds', w: 2.0, h: 2.1, color: '#7c9eb2', draw: 'bed' },
    { type: 'queen_bed', name: 'Queen Bed', cat: 'Beds', w: 1.6, h: 2.05, color: '#81b29a', draw: 'bed' },
    { type: 'twin_bed', name: 'Twin Bed', cat: 'Beds', w: 1.05, h: 1.95, color: '#e07a5f', draw: 'bed' },
    { type: 'bunk_bed', name: 'Bunk Bed', cat: 'Beds', w: 1.05, h: 2.0, color: '#3d5a80', draw: 'bunk' },
    { type: 'crib', name: 'Baby Crib', cat: 'Beds', w: 0.75, h: 1.35, color: '#f8fafc', draw: 'crib' },
    { type: 'exam_bed', name: 'Exam Bed', cat: 'Beds', w: 0.85, h: 1.95, color: '#e5e7eb', draw: 'exambed' },

    // Tables & Desks (15)
    { type: 'coffee_table', name: 'Coffee Table', cat: 'Tables', w: 1.2, h: 0.6, color: '#d4a373', draw: 'table' },
    { type: 'side_table', name: 'Side Table', cat: 'Tables', w: 0.5, h: 0.5, color: '#c87d55', draw: 'table' },
    { type: 'dining_table', name: 'Dining Table', cat: 'Tables', w: 1.8, h: 0.95, color: '#c87d55', draw: 'table' },
    { type: 'round_table', name: 'Round Table', cat: 'Tables', w: 1.15, h: 1.15, color: '#d4a373', draw: 'roundtable' },
    { type: 'writing_desk', name: 'Writing Desk', cat: 'Tables', w: 1.3, h: 0.65, color: '#d4a373', draw: 'desk' },
    { type: 'l_desk', name: 'L-Desk', cat: 'Tables', w: 1.6, h: 1.4, color: '#94a3b8', draw: 'ldesk' },
    { type: 'gaming_desk', name: 'Gaming Desk', cat: 'Tables', w: 1.5, h: 0.75, color: '#1e293b', draw: 'gamingdesk' },
    { type: 'teacher_desk', name: 'Teacher Desk', cat: 'Tables', w: 1.4, h: 0.7, color: '#c87d55', draw: 'desk' },
    { type: 'student_desk', name: 'Student Desk', cat: 'Tables', w: 0.75, h: 0.55, color: '#d4a373', draw: 'studentdesk' },
    { type: 'conference_table', name: 'Conference Table', cat: 'Tables', w: 3.0, h: 1.2, color: '#8d7b68', draw: 'table' },
    { type: 'lab_bench', name: 'Lab Bench', cat: 'Tables', w: 2.2, h: 0.8, color: '#4a5568', draw: 'labbench' },
    { type: 'workbench', name: 'Workbench', cat: 'Tables', w: 2.0, h: 0.75, color: '#c87d55', draw: 'workbench' },
    { type: 'sideboard', name: 'Sideboard', cat: 'Tables', w: 1.6, h: 0.45, color: '#9d8189', draw: 'cabinet' },
    { type: 'reception', name: 'Reception Counter', cat: 'Tables', w: 2.2, h: 0.75, color: '#3d5a80', draw: 'counter' },
    { type: 'kitchen_island', name: 'Kitchen Island', cat: 'Tables', w: 1.8, h: 0.9, color: '#e5e7eb', draw: 'island' },

    // Kitchen & Appliances (8)
    { type: 'counter_run', name: 'Countertop', cat: 'Kitchen', w: 1.5, h: 0.65, color: '#e5e7eb', draw: 'counter' },
    { type: 'stove', name: 'Stove (4-Burner)', cat: 'Kitchen', w: 0.75, h: 0.65, color: '#cbd5e1', draw: 'stove' },
    { type: 'fridge', name: 'Refrigerator', cat: 'Kitchen', w: 0.85, h: 0.75, color: '#e5e7eb', draw: 'fridge' },
    { type: 'kitchen_sink', name: 'Kitchen Sink', cat: 'Kitchen', w: 0.85, h: 0.65, color: '#e5e7eb', draw: 'ksink' },
    { type: 'espresso', name: 'Espresso Machine', cat: 'Kitchen', w: 0.75, h: 0.55, color: '#4a5568', draw: 'espresso' },
    { type: 'display_case', name: 'Display Case', cat: 'Kitchen', w: 1.5, h: 0.65, color: '#bae6fd', draw: 'displaycase' },
    { type: 'microwave', name: 'Microwave Station', cat: 'Kitchen', w: 0.9, h: 0.6, color: '#d1d5db', draw: 'microwave' },
    { type: 'water_cooler', name: 'Water Cooler', cat: 'Kitchen', w: 0.42, h: 0.42, color: '#e0f2fe', draw: 'cooler' },

    // Bath & Laundry (7)
    { type: 'bathtub', name: 'Bathtub', cat: 'Bath', w: 1.7, h: 0.8, color: '#f8fafc', draw: 'bathtub' },
    { type: 'shower', name: 'Walk-In Shower', cat: 'Bath', w: 1.0, h: 1.0, color: '#e0f2fe', draw: 'shower' },
    { type: 'toilet', name: 'Toilet', cat: 'Bath', w: 0.48, h: 0.72, color: '#f8fafc', draw: 'toilet' },
    { type: 'vanity', name: 'Vanity Sink', cat: 'Bath', w: 1.0, h: 0.55, color: '#f8fafc', draw: 'vanity' },
    { type: 'washer', name: 'Washing Machine', cat: 'Bath', w: 0.65, h: 0.65, color: '#e5e7eb', draw: 'washer' },
    { type: 'laundry_basket', name: 'Laundry Basket', cat: 'Bath', w: 0.48, h: 0.48, color: '#d4a373', draw: 'basket' },
    { type: 'towel_rack', name: 'Towel Rack', cat: 'Bath', w: 0.65, h: 0.25, color: '#94a3b8', draw: 'rack' },

    // Storage & Wall Fixtures (14)
    { type: 'wardrobe', name: 'Wardrobe', cat: 'Storage', w: 1.4, h: 0.6, color: '#c87d55', draw: 'wardrobe' },
    { type: 'dresser', name: 'Dresser', cat: 'Storage', w: 1.2, h: 0.5, color: '#d4a373', draw: 'cabinet' },
    { type: 'bookshelf', name: 'Tall Bookshelf', cat: 'Storage', w: 1.2, h: 0.4, color: '#8d7b68', draw: 'bookshelf' },
    { type: 'cubby', name: 'Low Cubby Shelf', cat: 'Storage', w: 1.3, h: 0.4, color: '#d4a373', draw: 'bookshelf' },
    { type: 'filing_cab', name: 'Filing Cabinet', cat: 'Storage', w: 0.55, h: 0.6, color: '#94a3b8', draw: 'cabinet' },
    { type: 'lockers', name: 'Locker Bank', cat: 'Storage', w: 1.8, h: 0.5, color: '#3d5a80', draw: 'lockers' },
    { type: 'tool_cab', name: 'Tool Cabinet', cat: 'Storage', w: 1.1, h: 0.55, color: '#c53030', draw: 'cabinet' },
    { type: 'toy_chest', name: 'Toy Chest', cat: 'Storage', w: 0.9, h: 0.48, color: '#f2cc8f', draw: 'cabinet' },
    { type: 'tv_console', name: 'TV Console + TV', cat: 'Storage', w: 1.8, h: 0.45, color: '#334155', draw: 'tv' },
    { type: 'whiteboard', name: 'Whiteboard', cat: 'Storage', w: 2.6, h: 0.14, color: '#f8fafc', draw: 'board' },
    { type: 'mirror', name: 'Wall Mirror', cat: 'Storage', w: 1.2, h: 0.12, color: '#bae6fd', draw: 'mirror' },
    { type: 'proj_screen', name: 'Projection Screen', cat: 'Storage', w: 2.2, h: 0.14, color: '#f1f5f9', draw: 'board' },
    { type: 'acoustic_panel', name: 'Acoustic Panel', cat: 'Storage', w: 1.2, h: 0.12, color: '#475569', draw: 'acoustic' },
    { type: 'partition', name: 'Partition Wall', cat: 'Storage', w: 1.8, h: 0.18, color: '#64748b', draw: 'partition' },

    // Tech, Music & Specialty (16)
    { type: 'piano', name: 'Upright Piano', cat: 'Specialty', w: 1.5, h: 0.62, color: '#1e293b', draw: 'piano' },
    { type: 'drums', name: 'Drum Kit', cat: 'Specialty', w: 1.6, h: 1.2, color: '#e07a5f', draw: 'drums' },
    { type: 'amp', name: 'Guitar Amp', cat: 'Specialty', w: 0.65, h: 0.35, color: '#1e293b', draw: 'amp' },
    { type: 'easel', name: 'Art Easel', cat: 'Specialty', w: 0.65, h: 0.65, color: '#d4a373', draw: 'easel' },
    { type: 'treadmill', name: 'Treadmill', cat: 'Specialty', w: 0.85, h: 1.9, color: '#334155', draw: 'treadmill' },
    { type: 'weight_bench', name: 'Weight Bench', cat: 'Specialty', w: 0.7, h: 1.5, color: '#475569', draw: 'weightbench' },
    { type: 'dumbbell_rack', name: 'Dumbbell Rack', cat: 'Specialty', w: 1.4, h: 0.48, color: '#334155', draw: 'dumbbells' },
    { type: 'yoga_mat', name: 'Yoga Mat', cat: 'Specialty', w: 0.7, h: 1.8, color: '#81b29a', draw: 'yogamat', isRug: true },
    { type: 'med_cart', name: 'Medical Cart', cat: 'Specialty', w: 0.6, h: 0.48, color: '#e2e8f0', draw: 'cart' },
    { type: 'server_rack', name: 'Server Rack', cat: 'Specialty', w: 0.8, h: 0.9, color: '#1e293b', draw: 'server' },
    { type: 'printer3d', name: '3D Printer Station', cat: 'Specialty', w: 0.7, h: 0.6, color: '#475569', draw: 'printer' },
    { type: 'arcade', name: 'Arcade Cabinet', cat: 'Specialty', w: 0.75, h: 0.75, color: '#3d5a80', draw: 'arcade' },
    { type: 'car', name: 'Parked Car', cat: 'Specialty', w: 2.0, h: 4.2, color: '#3d5a80', draw: 'car' },
    { type: 'bicycle', name: 'Bicycle', cat: 'Specialty', w: 0.55, h: 1.65, color: '#e07a5f', draw: 'bike' },
    { type: 'clothing_rack', name: 'Clothing Rack', cat: 'Specialty', w: 1.4, h: 0.5, color: '#94a3b8', draw: 'clothingrack' },
    { type: 'mannequin', name: 'Mannequin', cat: 'Specialty', w: 0.5, h: 0.5, color: '#f2cc8f', draw: 'mannequin' },

    // Decor & Rugs (10)
    { type: 'rug_large', name: 'Large Area Rug', cat: 'Rugs', w: 2.8, h: 1.9, color: '#d4a373', draw: 'rug', isRug: true },
    { type: 'rug_round', name: 'Round Rug', cat: 'Rugs', w: 1.8, h: 1.8, color: '#81b29a', draw: 'roundrug', isRug: true },
    { type: 'rug_runner', name: 'Runner / Bath Mat', cat: 'Rugs', w: 1.6, h: 0.7, color: '#9d8189', draw: 'rug', isRug: true },
    { type: 'play_mat', name: 'Play Mat', cat: 'Rugs', w: 2.0, h: 1.5, color: '#f2cc8f', draw: 'playmat', isRug: true },
    { type: 'plant_lg', name: 'Large Plant', cat: 'Decor', w: 0.65, h: 0.65, color: '#3b7a57', draw: 'plant' },
    { type: 'plant_sm', name: 'Small Plant', cat: 'Decor', w: 0.42, h: 0.42, color: '#5f8f72', draw: 'plant' },
    { type: 'floor_lamp', name: 'Floor Lamp', cat: 'Decor', w: 0.42, h: 0.42, color: '#f2cc8f', draw: 'lamp' },
    { type: 'fan', name: 'Standing Fan', cat: 'Decor', w: 0.45, h: 0.45, color: '#94a3b8', draw: 'fan' },
    { type: 'trash_bin', name: 'Trash Bin', cat: 'Decor', w: 0.36, h: 0.36, color: '#64748b', draw: 'bin' },
    { type: 'fireplace', name: 'Fireplace', cat: 'Decor', w: 1.4, h: 0.48, color: '#8b453c', draw: 'fireplace' },
  ];

  // O(1) lookup Map
  const CATALOG_MAP = new Map(CATALOG.map((c) => [c.type, c]));

  // Room presets (21 rooms across 4 categories)
  const PRESETS = [
    // House (8)
    { id: 'living', name: 'Living Room', cat: 'House', w: 6, h: 5, floor: 'oak', wall: '#1e293b', dot: '#5f8f72' },
    { id: 'bedroom', name: 'Master Bedroom', cat: 'House', w: 5.5, h: 4.5, floor: 'walnut', wall: '#8d7b68', dot: '#7c9eb2' },
    { id: 'kitchen', name: 'Kitchen', cat: 'House', w: 5, h: 4, floor: 'tile', wall: '#1e293b', dot: '#e5e7eb' },
    { id: 'bathroom', name: 'Bathroom', cat: 'House', w: 3.5, h: 3, floor: 'checker', wall: '#4d6b53', dot: '#bae6fd' },
    { id: 'dining', name: 'Dining Room', cat: 'House', w: 5, h: 4, floor: 'herringbone', wall: '#8b453c', dot: '#c87d55' },
    { id: 'study', name: 'Home Office', cat: 'House', w: 4.5, h: 3.5, floor: 'oak', wall: '#1e293b', dot: '#3d5a80' },
    { id: 'kids', name: 'Kids / Playroom', cat: 'House', w: 5, h: 4, floor: 'carpet', wall: '#4d6b53', dot: '#f2cc8f' },
    { id: 'garage', name: 'Garage / Workshop', cat: 'House', w: 6.5, h: 6, floor: 'concrete', wall: '#475569', dot: '#c53030' },

    // Education (4)
    { id: 'classroom', name: 'Classroom', cat: 'Education', w: 8.5, h: 6.5, floor: 'vinyl', wall: '#1e293b', dot: '#d4a373' },
    { id: 'lab', name: 'Science Lab', cat: 'Education', w: 8, h: 6, floor: 'tile', wall: '#1e293b', dot: '#4a5568' },
    { id: 'library', name: 'Library', cat: 'Education', w: 7.5, h: 6, floor: 'herringbone', wall: '#8d7b68', dot: '#8d7b68' },
    { id: 'music', name: 'Art & Music Studio', cat: 'Education', w: 6.5, h: 5, floor: 'oak', wall: '#8b453c', dot: '#e07a5f' },

    // Work & Public (4)
    { id: 'office', name: 'Corporate Office', cat: 'Work', w: 8.5, h: 6, floor: 'carpet', wall: '#1e293b', dot: '#3d5a80' },
    { id: 'conference', name: 'Boardroom', cat: 'Work', w: 7, h: 4.5, floor: 'walnut', wall: '#1e293b', dot: '#8d7b68' },
    { id: 'cafe', name: 'Cafe / Restaurant', cat: 'Work', w: 8, h: 6, floor: 'checker', wall: '#8b453c', dot: '#c87d55' },
    { id: 'retail', name: 'Retail Boutique', cat: 'Work', w: 7, h: 5.5, floor: 'concrete', wall: '#1e293b', dot: '#9d8189' },

    // Specialized (5)
    { id: 'gym', name: 'Gym / Fitness', cat: 'Special', w: 7.5, h: 5.5, floor: 'turf', wall: '#1e293b', dot: '#334155' },
    { id: 'clinic', name: 'Medical Clinic', cat: 'Special', w: 5, h: 4.5, floor: 'vinyl', wall: '#4d6b53', dot: '#e2e8f0' },
    { id: 'studio_apt', name: 'Studio Apartment', cat: 'Special', w: 6.5, h: 5.5, floor: 'oak', wall: '#1e293b', dot: '#81b29a' },
    { id: 'gaming', name: 'Gaming Studio', cat: 'Special', w: 4.5, h: 4, floor: 'concrete', wall: '#1e293b', dot: '#3d5a80' },
    { id: 'blank', name: 'Blank Room', cat: 'Special', w: 6, h: 5, floor: 'oak', wall: '#1e293b', dot: '#cbd5e1' },
  ];

  const PRESETS_MAP = new Map(PRESETS.map((p) => [p.id, p]));

  // Compiled regex table for forgiving custom prompt mapping
  const PROMPT_RULES = [
    { re: /bake|cafe|coffee|restaur|pizza|bistro|diner/, preset: 'cafe' },
    { re: /kitchen|pantry|cook/, preset: 'kitchen' },
    { re: /living|lounge|den|parlor/, preset: 'living' },
    { re: /dining|banquet/, preset: 'dining' },
    { re: /bed|hotel|sleep|dorm/, preset: 'bedroom' },
    { re: /bath|spa|sauna|wash|toilet|restroom/, preset: 'bathroom' },
    { re: /kid|play|nursery|daycare/, preset: 'kids' },
    { re: /class|school|lecture|dojo|seminar/, preset: 'classroom' },
    { re: /lab|science|potion|chem|bio/, preset: 'lab' },
    { re: /book|lib|read/, preset: 'library' },
    { re: /music|band|podcast|art|paint|studio/, preset: 'music' },
    { re: /game|stream|arcade|server|tech|cyber/, preset: 'gaming' },
    { re: /gym|fit|yoga|workout|pilates/, preset: 'gym' },
    { re: /shop|store|boutique|barber|salon|retail/, preset: 'retail' },
    { re: /med|clinic|doctor|dentist|hospital|vet/, preset: 'clinic' },
    { re: /car|garage|work|repair|maker/, preset: 'garage' },
    { re: /board|meet|confer/, preset: 'conference' },
    { re: /office|cowork|desk/, preset: 'office' },
    { re: /apt|apartment|flat|loft/, preset: 'studio_apt' },
  ];

  const FLOOR_OPTIONS = [
    { value: 'oak', label: 'Light Oak' },
    { value: 'walnut', label: 'Warm Walnut' },
    { value: 'herringbone', label: 'Herringbone Parquet' },
    { value: 'tile', label: 'White Ceramic Tile' },
    { value: 'checker', label: 'Checkerboard Tile' },
    { value: 'concrete', label: 'Slate Concrete' },
    { value: 'carpet', label: 'Soft Carpet' },
    { value: 'vinyl', label: 'Mint Vinyl' },
    { value: 'tatami', label: 'Tatami Mat' },
    { value: 'blueprint', label: 'Blueprint Grid' },
    { value: 'turf', label: 'Court Turf' },
  ];

  const ROOM_COLOR_ACCENTS = ['#5f8f72', '#7c9eb2', '#e07a5f', '#3d5a80', '#81b29a', '#9d8189', '#c87d55'];

  window.RoomForgeData = {
    CONSTANTS,
    ITEM_SWATCHES,
    WALL_SWATCHES,
    PRESET_CATS,
    CATALOG_CATS,
    CATALOG,
    CATALOG_MAP,
    PRESETS,
    PRESETS_MAP,
    PROMPT_RULES,
    FLOOR_OPTIONS,
    ROOM_COLOR_ACCENTS,
  };
})();
