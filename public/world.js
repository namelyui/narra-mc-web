(function (global) {
  'use strict';

  const CHUNK_W = 16;
  const CHUNK_H = 128;
  const SEA_LEVEL = 28;

  const BLOCKS = [
    { id: 0,  name: 'Air',            solid: false, transparent: true,  liquid: false, cross: false, translucent: false, top: null,           side: null,           bottom: null,           color: '#000000', hardness: 0,    tool: null,      requiresPickaxe: false, dropId: 0,   mat: 'stone', maxStack: 64 },
    { id: 1,  name: 'Grass',          solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'grass_top',    side: 'grass_side',   bottom: 'dirt',         color: '#5ca342', hardness: 0.6,  tool: 'shovel',  requiresPickaxe: false, dropId: 2,   mat: 'grass', maxStack: 64 },
    { id: 2,  name: 'Dirt',           solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'dirt',         side: 'dirt',         bottom: 'dirt',         color: '#7e593c', hardness: 0.5,  tool: 'shovel',  requiresPickaxe: false, dropId: 2,   mat: 'dirt',  maxStack: 64 },
    { id: 3,  name: 'Stone',          solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'stone',        side: 'stone',        bottom: 'stone',        color: '#888a8f', hardness: 1.5,  tool: 'pickaxe', requiresPickaxe: true,  dropId: 4,   mat: 'stone', maxStack: 64 },
    { id: 4,  name: 'Cobblestone',    solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'cobble',       side: 'cobble',       bottom: 'cobble',       color: '#6e7075', hardness: 2.0,  tool: 'pickaxe', requiresPickaxe: true,  dropId: 4,   mat: 'stone', maxStack: 64 },
    { id: 5,  name: 'Oak Planks',     solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'planks',       side: 'planks',       bottom: 'planks',       color: '#ad8452', hardness: 2.0,  tool: 'axe',     requiresPickaxe: false, dropId: 5,   mat: 'wood',  maxStack: 64 },
    { id: 6,  name: 'Oak Log',        solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'log_top',      side: 'log_side',     bottom: 'log_top',      color: '#6e5032', hardness: 2.0,  tool: 'axe',     requiresPickaxe: false, dropId: 6,   mat: 'wood',  maxStack: 64 },
    { id: 7,  name: 'Oak Leaves',     solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, top: 'leaves',       side: 'leaves',       bottom: 'leaves',       color: '#468934', hardness: 0.2,  tool: null,      requiresPickaxe: false, dropId: 0,   mat: 'grass', maxStack: 64 },
    { id: 8,  name: 'Bricks',         solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'bricks',       side: 'bricks',       bottom: 'bricks',       color: '#a9483b', hardness: 2.0,  tool: 'pickaxe', requiresPickaxe: true,  dropId: 8,   mat: 'stone', maxStack: 64 },
    { id: 9,  name: 'Glass',          solid: true,  transparent: true,  liquid: false, cross: false, translucent: true,  top: 'glass',        side: 'glass',        bottom: 'glass',        color: '#bce4f2', hardness: 0.3,  tool: null,      requiresPickaxe: false, dropId: 0,   mat: 'glass', maxStack: 64 },
    { id: 10, name: 'Sand',           solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'sand',         side: 'sand',         bottom: 'sand',         color: '#ded09d', hardness: 0.5,  tool: 'shovel',  requiresPickaxe: false, dropId: 10,  mat: 'sand',  maxStack: 64 },
    { id: 11, name: 'Water',          solid: false, transparent: true,  liquid: true,  cross: false, translucent: true,  top: 'water',        side: 'water',        bottom: 'water',        color: '#3474e0', hardness: 0,    tool: null,      requiresPickaxe: false, dropId: 0,   mat: 'glass', maxStack: 64 },
    { id: 12, name: 'Bedrock',        solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'bedrock',      side: 'bedrock',      bottom: 'bedrock',      color: '#38393e', hardness: -1,   tool: null,      requiresPickaxe: false, dropId: 0,   mat: 'stone', maxStack: 64 },
    { id: 13, name: 'Snow',           solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'snow',         side: 'snow',         bottom: 'snow',         color: '#eff4f8', hardness: 0.3,  tool: 'shovel',  requiresPickaxe: false, dropId: 13,  mat: 'snow',  maxStack: 64 },
    { id: 14, name: 'Flower',         solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, top: 'flower',       side: 'flower',       bottom: 'flower',       color: '#e64242', hardness: 0.05, tool: null,      requiresPickaxe: false, dropId: 14,  mat: 'grass', maxStack: 64 },
    { id: 15, name: 'Tall Grass',     solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, top: 'tall_grass',   side: 'tall_grass',   bottom: 'tall_grass',   color: '#589c3d', hardness: 0.05, tool: null,      requiresPickaxe: false, dropId: 0,   mat: 'grass', maxStack: 64 },
    { id: 16, name: 'Stone Bricks',   solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'stone_bricks', side: 'stone_bricks', bottom: 'stone_bricks', color: '#7c7e83', hardness: 1.5,  tool: 'pickaxe', requiresPickaxe: true,  dropId: 16,  mat: 'stone', maxStack: 64 },
    { id: 17, name: 'Birch Planks',   solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'birch_planks', side: 'birch_planks', bottom: 'birch_planks', color: '#d8cb9a', hardness: 2.0,  tool: 'axe',     requiresPickaxe: false, dropId: 17,  mat: 'wood',  maxStack: 64 },
    { id: 18, name: 'Dark Planks',    solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'dark_planks',  side: 'dark_planks',  bottom: 'dark_planks',  color: '#4e3722', hardness: 2.0,  tool: 'axe',     requiresPickaxe: false, dropId: 18,  mat: 'wood',  maxStack: 64 },
    { id: 19, name: 'Birch Log',      solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'birch_log_top',side: 'birch_log_side',bottom: 'birch_log_top',color: '#dedcd5', hardness: 2.0,  tool: 'axe',     requiresPickaxe: false, dropId: 19,  mat: 'wood',  maxStack: 64 },
    { id: 20, name: 'Gravel',         solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'gravel',       side: 'gravel',       bottom: 'gravel',       color: '#888481', hardness: 0.6,  tool: 'shovel',  requiresPickaxe: false, dropId: 20,  mat: 'sand',  maxStack: 64 },
    { id: 21, name: 'Clay',           solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'clay',         side: 'clay',         bottom: 'clay',         color: '#9ca4b3', hardness: 0.6,  tool: 'shovel',  requiresPickaxe: false, dropId: 21,  mat: 'dirt',  maxStack: 64 },
    { id: 22, name: 'Sandstone',      solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'sandstone_top',side: 'sandstone_side',bottom: 'sandstone_top',color: '#dfd3a4', hardness: 0.8,  tool: 'pickaxe', requiresPickaxe: true,  dropId: 22,  mat: 'stone', maxStack: 64 },
    { id: 23, name: 'Obsidian',       solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'obsidian',     side: 'obsidian',     bottom: 'obsidian',     color: '#1b1429', hardness: 10.0, tool: 'pickaxe', requiresPickaxe: true,  dropId: 23,  mat: 'stone', maxStack: 64 },
    { id: 24, name: 'Glowstone',      solid: true,  transparent: false, liquid: false, cross: false, translucent: false, emissive: true, light: 15, top: 'glowstone', side: 'glowstone', bottom: 'glowstone', color: '#f7ca62', hardness: 0.3, tool: null, requiresPickaxe: false, dropId: 24, mat: 'glass', maxStack: 64 },
    { id: 25, name: 'Gold Block',     solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'gold_block',   side: 'gold_block',   bottom: 'gold_block',   color: '#f2c83b', hardness: 3.0,  tool: 'pickaxe', requiresPickaxe: true,  dropId: 25,  mat: 'stone', maxStack: 64 },
    { id: 26, name: 'Diamond Block',  solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'diamond_block',side: 'diamond_block',bottom: 'diamond_block',color: '#52dfdb', hardness: 5.0,  tool: 'pickaxe', requiresPickaxe: true,  dropId: 26,  mat: 'stone', maxStack: 64 },
    { id: 27, name: 'Red Wool',       solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'wool_red',     side: 'wool_red',     bottom: 'wool_red',     color: '#b63535', hardness: 0.8,  tool: null,      requiresPickaxe: false, dropId: 27,  mat: 'wood',  maxStack: 64 },
    { id: 28, name: 'Blue Wool',      solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'wool_blue',    side: 'wool_blue',    bottom: 'wool_blue',    color: '#3856b8', hardness: 0.8,  tool: null,      requiresPickaxe: false, dropId: 28,  mat: 'wood',  maxStack: 64 },
    { id: 29, name: 'Green Wool',     solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'wool_green',   side: 'wool_green',   bottom: 'wool_green',   color: '#468a38', hardness: 0.8,  tool: null,      requiresPickaxe: false, dropId: 29,  mat: 'wood',  maxStack: 64 },
    { id: 30, name: 'White Wool',     solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'wool_white',   side: 'wool_white',   bottom: 'wool_white',   color: '#eceef2', hardness: 0.8,  tool: null,      requiresPickaxe: false, dropId: 30,  mat: 'wood',  maxStack: 64 },
    { id: 31, name: 'Ice',            solid: true,  transparent: true,  liquid: false, cross: false, translucent: true,  top: 'ice',          side: 'ice',          bottom: 'ice',          color: '#96c8ff', hardness: 0.5,  tool: 'pickaxe', requiresPickaxe: false, dropId: 0,   mat: 'glass', maxStack: 64 },
    { id: 32, name: 'Coal Ore',       solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'coal_ore',     side: 'coal_ore',     bottom: 'coal_ore',     color: '#44464b', hardness: 3.0,  tool: 'pickaxe', requiresPickaxe: true,  dropId: 102, mat: 'stone', maxStack: 64 },
    { id: 33, name: 'Iron Ore',       solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'iron_ore',     side: 'iron_ore',     bottom: 'iron_ore',     color: '#b89578', hardness: 3.5,  tool: 'pickaxe', requiresPickaxe: true,  dropId: 103, mat: 'stone', maxStack: 64 },
    { id: 34, name: 'Diamond Ore',    solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'diamond_ore',  side: 'diamond_ore',  bottom: 'diamond_ore',  color: '#4cd8d2', hardness: 4.5,  tool: 'pickaxe', requiresPickaxe: true,  dropId: 104, mat: 'stone', maxStack: 64 },
    { id: 35, name: 'Crafting Table', solid: true,  transparent: false, liquid: false, cross: false, translucent: false, interactive: 'crafting', top: 'crafting_top', side: 'crafting_side',bottom: 'planks',       color: '#a87b48', hardness: 2.0,  tool: 'axe',     requiresPickaxe: false, dropId: 35,  mat: 'wood',  maxStack: 64 },
    { id: 36, name: 'Torch',          solid: false, transparent: true,  liquid: false, cross: false, translucent: false, shape: 'torch', emissive: true, light: 14, top: 'torch', side: 'torch', bottom: 'torch', color: '#ffcf5c', hardness: 0.05, tool: null, requiresPickaxe: false, dropId: 36, mat: 'wood', maxStack: 64 },
    { id: 37, name: 'Furnace',        solid: true,  transparent: false, liquid: false, cross: false, translucent: false, directional: true, interactive: 'furnace', top: 'furnace_top', front: 'furnace_front', side: 'furnace_side', bottom: 'furnace_top', color: '#787b82', hardness: 3.0, tool: 'pickaxe', requiresPickaxe: true, dropId: 37, mat: 'stone', maxStack: 64 },
    { id: 38, name: 'Chest',          solid: true,  transparent: false, liquid: false, cross: false, translucent: false, directional: true, interactive: 'chest',   top: 'chest_top',   front: 'chest_front',   side: 'chest_side',   bottom: 'chest_top',   color: '#9e703b', hardness: 2.0, tool: 'axe',     requiresPickaxe: false, dropId: 38, mat: 'wood',  maxStack: 64 },
    { id: 39, name: 'Bed',            solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'slab', interactive: 'bed', top: 'bed_top', side: 'bed_side', bottom: 'planks', color: '#c43e3e', hardness: 0.5, tool: null, requiresPickaxe: false, dropId: 39, mat: 'wood', maxStack: 1 },
    { id: 40, name: 'Oak Slab',       solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'slab',  top: 'planks', side: 'planks', bottom: 'planks', color: '#ad8452', hardness: 1.5, tool: 'axe',     requiresPickaxe: false, dropId: 40, mat: 'wood',  maxStack: 64 },
    { id: 41, name: 'Cobble Stairs',  solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'stairs',top: 'cobble', side: 'cobble', bottom: 'cobble', color: '#6e7075', hardness: 2.0, tool: 'pickaxe', requiresPickaxe: true,  dropId: 41, mat: 'stone', maxStack: 64 },
    { id: 42, name: 'Oak Door',       solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'door',  interactive: 'door', top: 'door', side: 'door', bottom: 'door', color: '#9c7140', hardness: 2.0, tool: 'axe', requiresPickaxe: false, dropId: 42, mat: 'wood', maxStack: 64 },
    { id: 43, name: 'Oak Door (Open)',solid: false, transparent: true,  liquid: false, cross: false, translucent: false, shape: 'door_open', interactive: 'door', top: 'door', side: 'door', bottom: 'door', color: '#9c7140', hardness: 2.0, tool: 'axe', requiresPickaxe: false, dropId: 42, mat: 'wood', maxStack: 64 },
    { id: 44, name: 'Oak Fence',      solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'fence', top: 'planks', side: 'planks', bottom: 'planks', color: '#ad8452', hardness: 1.8, tool: 'axe',     requiresPickaxe: false, dropId: 44, mat: 'wood',  maxStack: 64 },
    { id: 45, name: 'Cactus',         solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'cactus_top', side: 'cactus_side', bottom: 'cactus_top', color: '#468a38', hardness: 0.4, tool: null, requiresPickaxe: false, dropId: 45, mat: 'grass', maxStack: 64 },
    { id: 46, name: 'Spruce Log',     solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'spruce_log_top', side: 'spruce_log_side', bottom: 'spruce_log_top', color: '#4c3420', hardness: 2.0, tool: 'axe', requiresPickaxe: false, dropId: 46, mat: 'wood', maxStack: 64 },
    { id: 47, name: 'Spruce Leaves',  solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, top: 'spruce_leaves', side: 'spruce_leaves', bottom: 'spruce_leaves', color: '#33612e', hardness: 0.2, tool: null, requiresPickaxe: false, dropId: 0, mat: 'grass', maxStack: 64 },
    { id: 48, name: 'Cobble Slab',    solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'slab',  top: 'cobble', side: 'cobble', bottom: 'cobble', color: '#6e7075', hardness: 2.0, tool: 'pickaxe', requiresPickaxe: true,  dropId: 48, mat: 'stone', maxStack: 64 },
    { id: 49, name: 'Lava',           solid: false, transparent: true,  liquid: true,  cross: false, translucent: true,  emissive: true, light: 15, top: 'lava', side: 'lava', bottom: 'lava', color: '#f97316', hardness: 0, tool: null, requiresPickaxe: false, dropId: 0, mat: 'stone', maxStack: 64 },
    { id: 50, name: 'Farmland',       solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'farmland', side: 'dirt', bottom: 'dirt', color: '#634229', hardness: 0.5, tool: 'shovel', requiresPickaxe: false, dropId: 2, mat: 'dirt', maxStack: 64 },
    { id: 51, name: 'Wheat Crop 1',   solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, crop: true, stage: 0, nextId: 52, top: 'wheat_0', side: 'wheat_0', bottom: 'wheat_0', color: '#84cc16', hardness: 0.05, tool: null, requiresPickaxe: false, dropId: 130, mat: 'grass', maxStack: 64 },
    { id: 52, name: 'Wheat Crop 2',   solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, crop: true, stage: 1, nextId: 53, top: 'wheat_1', side: 'wheat_1', bottom: 'wheat_1', color: '#a3e635', hardness: 0.05, tool: null, requiresPickaxe: false, dropId: 130, mat: 'grass', maxStack: 64 },
    { id: 53, name: 'Ripe Wheat',     solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, crop: true, stage: 2, top: 'wheat_2', side: 'wheat_2', bottom: 'wheat_2', color: '#eab308', hardness: 0.05, tool: null, requiresPickaxe: false, dropId: 131, mat: 'grass', maxStack: 64 },
    { id: 54, name: 'Oak Sapling',    solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, sapling: true, top: 'sapling', side: 'sapling', bottom: 'sapling', color: '#4d9938', hardness: 0.05, tool: null, requiresPickaxe: false, dropId: 54, mat: 'grass', maxStack: 64 },
    { id: 55, name: 'Redstone Dust',  solid: false, transparent: true,  liquid: false, cross: false, translucent: false, shape: 'carpet', top: 'redstone_off', side: 'redstone_off', bottom: 'redstone_off', color: '#7f1d1d', hardness: 0.05, tool: null, requiresPickaxe: false, dropId: 137, mat: 'stone', maxStack: 64 },
    { id: 56, name: 'Redstone (On)',  solid: false, transparent: true,  liquid: false, cross: false, translucent: false, shape: 'carpet', emissive: true, light: 7, top: 'redstone_on', side: 'redstone_on', bottom: 'redstone_on', color: '#ef4444', hardness: 0.05, tool: null, requiresPickaxe: false, dropId: 137, mat: 'stone', maxStack: 64 },
    { id: 57, name: 'Lever',          solid: false, transparent: true,  liquid: false, cross: false, translucent: false, shape: 'torch', interactive: 'lever', top: 'lever_off', side: 'lever_off', bottom: 'lever_off', color: '#78716c', hardness: 0.4, tool: null, requiresPickaxe: false, dropId: 57, mat: 'stone', maxStack: 64 },
    { id: 58, name: 'Lever (On)',     solid: false, transparent: true,  liquid: false, cross: false, translucent: false, shape: 'torch', interactive: 'lever', powerSource: true, top: 'lever_on', side: 'lever_on', bottom: 'lever_on', color: '#ef4444', hardness: 0.4, tool: null, requiresPickaxe: false, dropId: 57, mat: 'stone', maxStack: 64 },
    { id: 59, name: 'Pressure Plate', solid: false, transparent: true,  liquid: false, cross: false, translucent: false, shape: 'carpet', interactive: 'plate', top: 'plate', side: 'plate', bottom: 'plate', color: '#ad8452', hardness: 0.4, tool: 'axe', requiresPickaxe: false, dropId: 59, mat: 'wood', maxStack: 64 },
    { id: 60, name: 'Redstone Lamp',  solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'lamp_off', side: 'lamp_off', bottom: 'lamp_off', color: '#5c4129', hardness: 0.6, tool: null, requiresPickaxe: false, dropId: 60, mat: 'glass', maxStack: 64 },
    { id: 61, name: 'Redstone Lamp On',solid: true, transparent: false, liquid: false, cross: false, translucent: false, emissive: true, light: 15, top: 'lamp_on', side: 'lamp_on', bottom: 'lamp_on', color: '#fde047', hardness: 0.6, tool: null, requiresPickaxe: false, dropId: 60, mat: 'glass', maxStack: 64 },
    { id: 62, name: 'Netherrack',     solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'netherrack', side: 'netherrack', bottom: 'netherrack', color: '#7a2e2e', hardness: 0.4, tool: 'pickaxe', requiresPickaxe: true, dropId: 62, mat: 'stone', maxStack: 64 },
    { id: 63, name: 'Nether Portal',  solid: false, transparent: true,  liquid: false, cross: false, translucent: true,  emissive: true, light: 11, portal: true, top: 'portal', side: 'portal', bottom: 'portal', color: '#9333ea', hardness: -1, tool: null, requiresPickaxe: false, dropId: 0, mat: 'glass', maxStack: 1 },
    { id: 64, name: 'Soul Sand',      solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'soul_sand', side: 'soul_sand', bottom: 'soul_sand', color: '#4c3b30', hardness: 0.5, tool: 'shovel', requiresPickaxe: false, dropId: 64, mat: 'sand', maxStack: 64 },
    { id: 65, name: 'Quartz Ore',     solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'quartz_ore', side: 'quartz_ore', bottom: 'quartz_ore', color: '#e7dfd8', hardness: 2.5, tool: 'pickaxe', requiresPickaxe: true, dropId: 104, mat: 'stone', maxStack: 64 },
    { id: 66, name: 'Ladder',         solid: false, transparent: true,  liquid: false, cross: false, translucent: false, shape: 'ladder', climbable: true, top: 'ladder', side: 'ladder', bottom: 'ladder', color: '#a87d48', hardness: 0.4, tool: 'axe', requiresPickaxe: false, dropId: 66, mat: 'wood', maxStack: 64 },
    { id: 67, name: 'TNT',            solid: true,  transparent: false, liquid: false, cross: false, translucent: false, interactive: 'tnt', top: 'tnt_top', side: 'tnt_side', bottom: 'tnt_top', color: '#dc2626', hardness: 0.1, tool: null, requiresPickaxe: false, dropId: 67, mat: 'wood', maxStack: 64 },
    { id: 68, name: 'Enchanting Table', solid: true, transparent: true, liquid: false, cross: false, translucent: false, shape: 'slab', light: 7, interactive: 'enchant', top: 'enchant_top', side: 'enchant_side', bottom: 'obsidian', color: '#4c1d95', hardness: 4.0, tool: 'pickaxe', requiresPickaxe: true, dropId: 68, mat: 'stone', maxStack: 64 },
    { id: 69, name: 'Anvil',          solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'anvil', interactive: 'anvil', top: 'anvil', side: 'anvil', bottom: 'anvil', color: '#475569', hardness: 4.0, tool: 'pickaxe', requiresPickaxe: true, dropId: 69, mat: 'stone', maxStack: 64 },
    { id: 70, name: 'Bookshelf',      solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'planks', side: 'bookshelf', bottom: 'planks', color: '#8a5a32', hardness: 1.5, tool: 'axe', requiresPickaxe: false, dropId: 70, mat: 'wood', maxStack: 64 },
    { id: 71, name: 'Yellow Wool',    solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'wool_yellow', side: 'wool_yellow', bottom: 'wool_yellow', color: '#eab308', hardness: 0.8, tool: null, requiresPickaxe: false, dropId: 71, mat: 'wood', maxStack: 64 },
    { id: 72, name: 'Black Wool',     solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'wool_black', side: 'wool_black', bottom: 'wool_black', color: '#1e2028', hardness: 0.8, tool: null, requiresPickaxe: false, dropId: 72, mat: 'wood', maxStack: 64 },
    { id: 73, name: 'Mossy Cobble',   solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'mossy_cobble', side: 'mossy_cobble', bottom: 'mossy_cobble', color: '#4f6e49', hardness: 2.0, tool: 'pickaxe', requiresPickaxe: true, dropId: 73, mat: 'stone', maxStack: 64 },
    { id: 74, name: 'Oak Trapdoor',   solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'trapdoor', interactive: 'trapdoor', top: 'trapdoor', side: 'trapdoor', bottom: 'trapdoor', color: '#9c7140', hardness: 1.5, tool: 'axe', requiresPickaxe: false, dropId: 74, mat: 'wood', maxStack: 64 },
    { id: 75, name: 'Stone Button',   solid: false, transparent: true,  liquid: false, cross: false, translucent: false, shape: 'button', interactive: 'button', top: 'stone', side: 'stone', bottom: 'stone', color: '#888a8f', hardness: 0.4, tool: null, requiresPickaxe: false, dropId: 75, mat: 'stone', maxStack: 64 },
    { id: 76, name: 'Oak Sign',       solid: false, transparent: true,  liquid: false, cross: false, translucent: false, shape: 'sign', interactive: 'sign', top: 'planks', side: 'planks', bottom: 'planks', color: '#ad8452', hardness: 0.8, tool: 'axe', requiresPickaxe: false, dropId: 76, mat: 'wood', maxStack: 16 },
    { id: 77, name: 'Carrot Crop',    solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, crop: true, stage: 2, top: 'carrot_crop', side: 'carrot_crop', bottom: 'carrot_crop', color: '#f97316', hardness: 0.05, tool: null, requiresPickaxe: false, dropId: 163, mat: 'grass', maxStack: 64 },
    { id: 78, name: 'Potato Crop',    solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, crop: true, stage: 2, top: 'potato_crop', side: 'potato_crop', bottom: 'potato_crop', color: '#eab308', hardness: 0.05, tool: null, requiresPickaxe: false, dropId: 164, mat: 'grass', maxStack: 64 },
    { id: 79, name: 'Sugar Cane',     solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, top: 'sugar_cane', side: 'sugar_cane', bottom: 'sugar_cane', color: '#84cc16', hardness: 0.05, tool: null, requiresPickaxe: false, dropId: 79, mat: 'grass', maxStack: 64 },
    { id: 80, name: 'Pumpkin',        solid: true,  transparent: false, liquid: false, cross: false, translucent: false, directional: true, top: 'pumpkin_top', front: 'pumpkin_front', side: 'pumpkin_side', bottom: 'pumpkin_top', color: '#ea580c', hardness: 1.0, tool: 'axe', requiresPickaxe: false, dropId: 80, mat: 'wood', maxStack: 64 },
    { id: 81, name: 'Birch Sapling',  solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, sapling: true, top: 'sapling_birch', side: 'sapling_birch', bottom: 'sapling_birch', color: '#a3e635', hardness: 0.05, tool: null, requiresPickaxe: false, dropId: 81, mat: 'grass', maxStack: 64 },
    { id: 82, name: 'Spruce Sapling', solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, sapling: true, top: 'sapling_spruce', side: 'sapling_spruce', bottom: 'sapling_spruce', color: '#365314', hardness: 0.05, tool: null, requiresPickaxe: false, dropId: 82, mat: 'grass', maxStack: 64 },
    { id: 83, name: 'Rail',           solid: false, transparent: true,  liquid: false, cross: false, translucent: false, shape: 'carpet', rail: true, top: 'rail', side: 'rail', bottom: 'rail', color: '#94a3b8', hardness: 0.7, tool: 'pickaxe', requiresPickaxe: false, dropId: 83, mat: 'stone', maxStack: 64 },
    { id: 84, name: 'Redstone Torch', solid: false, transparent: true,  liquid: false, cross: false, translucent: false, shape: 'torch', emissive: true, light: 7, powerSource: true, top: 'redstone_torch', side: 'redstone_torch', bottom: 'redstone_torch', color: '#ef4444', hardness: 0.1, tool: null, requiresPickaxe: false, dropId: 84, mat: 'wood', maxStack: 64 },
    { id: 85, name: 'Piston',         solid: true,  transparent: false, liquid: false, cross: false, translucent: false, directional: true, top: 'piston_side', front: 'piston_front', side: 'piston_side', bottom: 'piston_side', color: '#9ca3af', hardness: 1.5, tool: 'pickaxe', requiresPickaxe: false, dropId: 85, mat: 'stone', maxStack: 64 },
    { id: 86, name: 'Piston Head',    solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'slab', top: 'piston_front', side: 'piston_side', bottom: 'piston_side', color: '#c29b61', hardness: 1.5, tool: null, requiresPickaxe: false, dropId: 0, mat: 'wood', maxStack: 64 },
    { id: 87, name: 'Jungle Log',     solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'jungle_log_top', side: 'jungle_log_side', bottom: 'jungle_log_top', color: '#5c4b2c', hardness: 2.0, tool: 'axe', requiresPickaxe: false, dropId: 87, mat: 'wood', maxStack: 64 },
    { id: 88, name: 'Jungle Leaves',  solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, top: 'jungle_leaves', side: 'jungle_leaves', bottom: 'jungle_leaves', color: '#399628', hardness: 0.2, tool: null, requiresPickaxe: false, dropId: 0, mat: 'grass', maxStack: 64 },
    { id: 89, name: 'Brewing Stand',  solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'torch', interactive: 'brewing', light: 4, top: 'brewing', side: 'brewing', bottom: 'cobble', color: '#f59e0b', hardness: 1.0, tool: 'pickaxe', requiresPickaxe: false, dropId: 89, mat: 'stone', maxStack: 64 },
    { id: 90, name: 'Nether Wart',    solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, crop: true, top: 'nether_wart', side: 'nether_wart', bottom: 'nether_wart', color: '#991b1b', hardness: 0.05, tool: null, requiresPickaxe: false, dropId: 175, mat: 'grass', maxStack: 64 },
    { id: 91, name: 'Nether Brick',   solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'nether_brick', side: 'nether_brick', bottom: 'nether_brick', color: '#3b191e', hardness: 2.0, tool: 'pickaxe', requiresPickaxe: true, dropId: 91, mat: 'stone', maxStack: 64 },
    { id: 92, name: 'Nether Fence',   solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'fence', top: 'nether_brick', side: 'nether_brick', bottom: 'nether_brick', color: '#3b191e', hardness: 2.0, tool: 'pickaxe', requiresPickaxe: true, dropId: 92, mat: 'stone', maxStack: 64 },
    { id: 93, name: 'End Stone',      solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'end_stone', side: 'end_stone', bottom: 'end_stone', color: '#dfd9a6', hardness: 3.0, tool: 'pickaxe', requiresPickaxe: true, dropId: 93, mat: 'stone', maxStack: 64 },
    { id: 94, name: 'End Portal Frame',solid: true, transparent: true,  liquid: false, cross: false, translucent: false, shape: 'slab', light: 4, interactive: 'end_frame', top: 'end_frame', side: 'end_stone', bottom: 'end_stone', color: '#2b5856', hardness: -1, tool: null, requiresPickaxe: false, dropId: 0, mat: 'stone', maxStack: 64 },
    { id: 95, name: 'End Portal',     solid: false, transparent: true,  liquid: false, cross: false, translucent: true,  emissive: true, light: 15, portal: true, top: 'end_portal', side: 'end_portal', bottom: 'end_portal', color: '#0f172a', hardness: -1, tool: null, requiresPickaxe: false, dropId: 0, mat: 'glass', maxStack: 1 },
    { id: 96, name: 'End Crystal',    solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, emissive: true, light: 12, shape: 'torch', crystal: true, top: 'end_crystal', side: 'end_crystal', bottom: 'end_crystal', color: '#e879f9', hardness: 0.2, tool: null, requiresPickaxe: false, dropId: 0, mat: 'glass', maxStack: 1 },
    { id: 97, name: 'Dragon Egg',     solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, emissive: true, light: 8, shape: 'anvil', top: 'dragon_egg', side: 'dragon_egg', bottom: 'dragon_egg', color: '#1e1b2e', hardness: 2.0, tool: null, requiresPickaxe: false, dropId: 97, mat: 'stone', maxStack: 1 },
    { id: 98, name: 'Deepslate',      solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'deepslate', side: 'deepslate', bottom: 'deepslate', color: '#474952', hardness: 2.5, tool: 'pickaxe', requiresPickaxe: true, dropId: 98, mat: 'stone', maxStack: 64 },
    { id: 99, name: 'Gold Ore',       solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'gold_ore', side: 'gold_ore', bottom: 'gold_ore', color: '#d4af37', hardness: 3.5, tool: 'pickaxe', requiresPickaxe: true, dropId: 172, mat: 'stone', maxStack: 64 }
  ];

  // Append-only Phase 2 & 3 Blocks [200..222] (fits in 1-byte Uint8Array chunks while leaving 100..199 free for ITEMS)
  BLOCKS[200] = { id: 200, name: 'Ancient Debris',    solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'ancient_debris_top', side: 'ancient_debris_side', bottom: 'ancient_debris_top', color: '#6b4d44', hardness: 6.0, tool: 'pickaxe', requiresPickaxe: true, dropId: 200, mat: 'stone', maxStack: 64 };
  BLOCKS[201] = { id: 201, name: 'Smithing Table',    solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'smithing_top', side: 'smithing_side', bottom: 'planks', color: '#3b323d', hardness: 2.0, tool: 'axe', dropId: 201, mat: 'wood', interactive: 'smithing', maxStack: 64 };
  BLOCKS[202] = { id: 202, name: 'Shulker Box',       solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'shulker_box', side: 'shulker_box', bottom: 'shulker_box', color: '#9c6aad', hardness: 2.0, tool: 'pickaxe', dropId: 202, mat: 'stone', interactive: 'shulker', maxStack: 1 };
  BLOCKS[203] = { id: 203, name: 'Beacon',            solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, emissive: true, light: 15, top: 'beacon', side: 'beacon', bottom: 'obsidian', color: '#6ef2ec', hardness: 3.0, tool: 'pickaxe', dropId: 203, mat: 'stone', interactive: 'beacon', maxStack: 64 };
  BLOCKS[204] = { id: 204, name: 'Purpur Block',      solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'purpur', side: 'purpur', bottom: 'purpur', color: '#a979ad', hardness: 2.2, tool: 'pickaxe', requiresPickaxe: true, dropId: 204, mat: 'stone', maxStack: 64 };
  BLOCKS[205] = { id: 205, name: 'End Rod',           solid: false, transparent: true,  liquid: false, cross: false, translucent: false, emissive: true, light: 14, shape: 'end_rod', top: 'end_rod', side: 'end_rod', bottom: 'end_rod', color: '#f8e6ff', hardness: 0.4, tool: null, dropId: 205, mat: 'stone', maxStack: 64 };
  BLOCKS[206] = { id: 206, name: 'Lantern',           solid: false, transparent: true,  liquid: false, cross: false, translucent: false, emissive: true, light: 15, shape: 'lantern', top: 'lantern', side: 'lantern', bottom: 'lantern', color: '#f9a825', hardness: 0.8, tool: 'pickaxe', dropId: 206, mat: 'stone', maxStack: 64 };
  BLOCKS[207] = { id: 207, name: 'Campfire',          solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, emissive: true, light: 14, shape: 'campfire', top: 'campfire_top', side: 'campfire_side', bottom: 'cobble', color: '#e67e22', hardness: 1.0, tool: 'axe', dropId: 102, mat: 'wood', interactive: 'campfire', maxStack: 64 };
  BLOCKS[208] = { id: 208, name: 'Glass Pane',        solid: true,  transparent: true,  liquid: false, cross: false, translucent: true,  shape: 'pane', directional: true, top: 'glass', side: 'glass', bottom: 'glass', color: '#b4ecff', hardness: 0.4, tool: null, dropId: 0, mat: 'glass', maxStack: 64 };
  BLOCKS[209] = { id: 209, name: 'Iron Bars',         solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'bars', directional: true, top: 'iron_bars', side: 'iron_bars', bottom: 'iron_bars', color: '#94a3b8', hardness: 2.5, tool: 'pickaxe', requiresPickaxe: true, dropId: 209, mat: 'stone', maxStack: 64 };
  BLOCKS[210] = { id: 210, name: 'Ender Chest',       solid: true,  transparent: false, liquid: false, cross: false, translucent: false, directional: true, light: 6, top: 'chest_top', side: 'ender_chest_side', front: 'ender_chest_front', bottom: 'obsidian', color: '#1b363a', hardness: 4.5, tool: 'pickaxe', requiresPickaxe: true, dropId: 23, mat: 'stone', interactive: 'ender_chest', maxStack: 64 };
  BLOCKS[211] = { id: 211, name: 'Stonecutter',       solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'stonecutter_top', side: 'stonecutter_side', bottom: 'cobble', color: '#8f969e', hardness: 2.0, tool: 'pickaxe', requiresPickaxe: true, dropId: 211, mat: 'stone', interactive: 'stonecutter', maxStack: 64 };
  BLOCKS[212] = { id: 212, name: 'Jukebox',           solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'jukebox_top', side: 'jukebox_side', bottom: 'planks', color: '#7b4c2e', hardness: 1.8, tool: 'axe', dropId: 212, mat: 'wood', interactive: 'jukebox', maxStack: 64 };
  BLOCKS[213] = { id: 213, name: 'Redstone Repeater', solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'repeater', directional: true, top: 'repeater_off', side: 'repeater_off', bottom: 'stone', color: '#b4b8c2', hardness: 0.3, tool: null, dropId: 213, mat: 'stone', interactive: 'repeater', maxStack: 64 };
  BLOCKS[214] = { id: 214, name: 'Hopper',            solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'hopper', top: 'hopper_top', side: 'hopper_side', bottom: 'hopper_side', color: '#4c515c', hardness: 2.2, tool: 'pickaxe', requiresPickaxe: true, dropId: 214, mat: 'stone', interactive: 'hopper', maxStack: 64 };
  BLOCKS[215] = { id: 215, name: 'Dispenser',         solid: true,  transparent: false, liquid: false, cross: false, translucent: false, directional: true, top: 'furnace_top', side: 'furnace_side', front: 'dispenser_front', bottom: 'cobble', color: '#7e838c', hardness: 2.5, tool: 'pickaxe', requiresPickaxe: true, dropId: 215, mat: 'stone', interactive: 'dispenser', maxStack: 64 };
  BLOCKS[216] = { id: 216, name: 'Powered Rail',      solid: false, transparent: true,  liquid: false, cross: false, translucent: false, shape: 'carpet', top: 'powered_rail', side: 'powered_rail', bottom: 'powered_rail', color: '#d9a426', hardness: 0.7, tool: 'pickaxe', dropId: 216, mat: 'stone', maxStack: 64 };
  BLOCKS[217] = { id: 217, name: 'Fire',              solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, emissive: true, light: 14, top: 'fire', side: 'fire', bottom: 'fire', color: '#ff7a18', hardness: 0.05, tool: null, dropId: 0, mat: 'grass', maxStack: 1 };
  BLOCKS[218] = { id: 218, name: 'Cherry Log',        solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'cherry_log_top', side: 'cherry_log_side', bottom: 'cherry_log_top', color: '#5b3940', hardness: 2.0, tool: 'axe', dropId: 218, mat: 'wood', maxStack: 64 };
  BLOCKS[219] = { id: 219, name: 'Cherry Leaves',     solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, lightBlock: 1, top: 'cherry_leaves', side: 'cherry_leaves', bottom: 'cherry_leaves', color: '#f3a4c8', hardness: 0.25, tool: null, dropId: 0, mat: 'grass', maxStack: 64 };
  BLOCKS[220] = { id: 220, name: 'Terracotta',        solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'terracotta', side: 'terracotta', bottom: 'terracotta', color: '#a85d44', hardness: 1.6, tool: 'pickaxe', requiresPickaxe: true, dropId: 220, mat: 'stone', maxStack: 64 };
  BLOCKS[221] = { id: 221, name: 'Red Sand',          solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'red_sand', side: 'red_sand', bottom: 'red_sand', color: '#c45b2d', hardness: 0.6, tool: 'shovel', dropId: 221, mat: 'sand', maxStack: 64 };
  BLOCKS[222] = { id: 222, name: 'Wither Skull',      solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, shape: 'skull', top: 'wither_skull', side: 'wither_skull', bottom: 'wither_skull', color: '#22262e', hardness: 1.0, tool: null, dropId: 222, mat: 'stone', maxStack: 64 };

  const ITEMS = {
    101: { id: 101, name: 'Stick',           maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    102: { id: 102, name: 'Coal',            maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    103: { id: 103, name: 'Iron Ingot',      maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    104: { id: 104, name: 'Diamond',         maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    110: { id: 110, name: 'Wood Pickaxe',    maxStack: 1,  tool: 'pickaxe', speed: 2.0, tier: 1, maxDurability: 60 },
    111: { id: 111, name: 'Stone Pickaxe',   maxStack: 1,  tool: 'pickaxe', speed: 4.0, tier: 2, maxDurability: 132 },
    112: { id: 112, name: 'Iron Pickaxe',    maxStack: 1,  tool: 'pickaxe', speed: 6.0, tier: 3, maxDurability: 251 },
    113: { id: 113, name: 'Diamond Pickaxe', maxStack: 1,  tool: 'pickaxe', speed: 8.5, tier: 4, maxDurability: 1562 },
    114: { id: 114, name: 'Wood Axe',        maxStack: 1,  tool: 'axe',     speed: 2.0, tier: 1, maxDurability: 60 },
    115: { id: 115, name: 'Stone Axe',       maxStack: 1,  tool: 'axe',     speed: 4.0, tier: 2, maxDurability: 132 },
    116: { id: 116, name: 'Wood Shovel',     maxStack: 1,  tool: 'shovel',  speed: 2.0, tier: 1, maxDurability: 60 },
    117: { id: 117, name: 'Stone Shovel',    maxStack: 1,  tool: 'shovel',  speed: 4.0, tier: 2, maxDurability: 132 },
    118: { id: 118, name: 'Wood Sword',      maxStack: 1,  tool: 'sword',   speed: 1.5, tier: 1, damage: 4, maxDurability: 60 },
    119: { id: 119, name: 'Stone Sword',     maxStack: 1,  tool: 'sword',   speed: 2.0, tier: 2, damage: 5, maxDurability: 132 },
    120: { id: 120, name: 'Diamond Sword',   maxStack: 1,  tool: 'sword',   speed: 3.0, tier: 4, damage: 7, maxDurability: 1562 },
    121: { id: 121, name: 'Apple',           maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 4 },
    122: { id: 122, name: 'Raw Porkchop',    maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 3 },
    123: { id: 123, name: 'Cooked Porkchop', maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 8 },
    124: { id: 124, name: 'Raw Beef',        maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 3 },
    125: { id: 125, name: 'Steak',           maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 8 },
    126: { id: 126, name: 'Bread',           maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 5 },
    127: { id: 127, name: 'Iron Sword',      maxStack: 1,  tool: 'sword',   speed: 2.5, tier: 3, damage: 6, maxDurability: 251 },
    128: { id: 128, name: 'Iron Axe',        maxStack: 1,  tool: 'axe',     speed: 6.0, tier: 3, damage: 5, maxDurability: 251 },
    129: { id: 129, name: 'Iron Shovel',     maxStack: 1,  tool: 'shovel',  speed: 6.0, tier: 3, maxDurability: 251 },
    130: { id: 130, name: 'Wheat Seeds',     maxStack: 64, tool: null,      speed: 1.0, tier: 0, plantable: 51 },
    131: { id: 131, name: 'Wheat',           maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    132: { id: 132, name: 'Wood Hoe',        maxStack: 1,  tool: 'hoe',     speed: 2.0, tier: 1, maxDurability: 60 },
    133: { id: 133, name: 'Iron Hoe',        maxStack: 1,  tool: 'hoe',     speed: 6.0, tier: 3, maxDurability: 251 },
    134: { id: 134, name: 'Bow',             maxStack: 1,  tool: 'bow',     speed: 1.0, tier: 2, maxDurability: 384 },
    135: { id: 135, name: 'Arrow',           maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    136: { id: 136, name: 'Flint & Steel',   maxStack: 1,  tool: 'flint',   speed: 1.0, tier: 2, maxDurability: 64 },
    137: { id: 137, name: 'Redstone Dust',   maxStack: 64, tool: null,      speed: 1.0, tier: 0, placeBlock: 55 },
    138: { id: 138, name: 'Gunpowder',       maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    139: { id: 139, name: 'Bone',            maxStack: 64, tool: null,      speed: 1.0, tier: 0, bonemeal: true },
    140: { id: 140, name: 'Leather Helmet',  maxStack: 1,  tool: null,      speed: 1.0, tier: 1, armorSlot: 'head',  defense: 2, maxDurability: 80 },
    141: { id: 141, name: 'Leather Tunic',   maxStack: 1,  tool: null,      speed: 1.0, tier: 1, armorSlot: 'chest', defense: 3, maxDurability: 100 },
    142: { id: 142, name: 'Iron Helmet',     maxStack: 1,  tool: null,      speed: 1.0, tier: 3, armorSlot: 'head',  defense: 3, maxDurability: 165 },
    143: { id: 143, name: 'Iron Chestplate', maxStack: 1,  tool: null,      speed: 1.0, tier: 3, armorSlot: 'chest', defense: 6, maxDurability: 240 },
    144: { id: 144, name: 'Diamond Helmet',  maxStack: 1,  tool: null,      speed: 1.0, tier: 4, armorSlot: 'head',  defense: 4, maxDurability: 363 },
    145: { id: 145, name: 'Diamond Chest',   maxStack: 1,  tool: null,      speed: 1.0, tier: 4, armorSlot: 'chest', defense: 8, maxDurability: 528 },
    146: { id: 146, name: 'Leather Pants',   maxStack: 1,  tool: null,      speed: 1.0, tier: 1, armorSlot: 'legs',  defense: 2, maxDurability: 95 },
    147: { id: 147, name: 'Leather Boots',   maxStack: 1,  tool: null,      speed: 1.0, tier: 1, armorSlot: 'feet',  defense: 1, maxDurability: 75 },
    148: { id: 148, name: 'Iron Leggings',   maxStack: 1,  tool: null,      speed: 1.0, tier: 3, armorSlot: 'legs',  defense: 5, maxDurability: 225 },
    149: { id: 149, name: 'Iron Boots',      maxStack: 1,  tool: null,      speed: 1.0, tier: 3, armorSlot: 'feet',  defense: 2, maxDurability: 195 },
    150: { id: 150, name: 'Diamond Leggings',maxStack: 1,  tool: null,      speed: 1.0, tier: 4, armorSlot: 'legs',  defense: 6, maxDurability: 495 },
    151: { id: 151, name: 'Diamond Boots',   maxStack: 1,  tool: null,      speed: 1.0, tier: 4, armorSlot: 'feet',  defense: 3, maxDurability: 429 },
    152: { id: 152, name: 'Shield',          maxStack: 1,  tool: null,      speed: 1.0, tier: 3, armorSlot: 'offhand', shield: true, maxDurability: 336 },
    153: { id: 153, name: 'Bucket',          maxStack: 1,  tool: null,      speed: 1.0, tier: 3 },
    154: { id: 154, name: 'Water Bucket',    maxStack: 1,  tool: null,      speed: 1.0, tier: 3 },
    155: { id: 155, name: 'Lava Bucket',     maxStack: 1,  tool: null,      speed: 1.0, tier: 3 },
    156: { id: 156, name: 'Oak Boat',        maxStack: 1,  tool: null,      speed: 1.0, tier: 1 },
    157: { id: 157, name: 'Raw Chicken',     maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 2 },
    158: { id: 158, name: 'Cooked Chicken',  maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 6 },
    159: { id: 159, name: 'Feather',         maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    160: { id: 160, name: 'Raw Fish',        maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 2 },
    161: { id: 161, name: 'Emerald',         maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    162: { id: 162, name: 'Fishing Rod',     maxStack: 1,  tool: 'rod',     speed: 1.0, tier: 1, maxDurability: 64 },
    163: { id: 163, name: 'Carrot',          maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 3, plantable: 77 },
    164: { id: 164, name: 'Potato',          maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 1, plantable: 78 },
    165: { id: 165, name: 'Baked Potato',    maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 5 },
    166: { id: 166, name: 'Cooked Fish',     maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 5 },
    167: { id: 167, name: 'Sugar',           maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    168: { id: 168, name: 'Pumpkin Pie',     maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 8 },
    169: { id: 169, name: 'Saddle',          maxStack: 1,  tool: null,      speed: 1.0, tier: 2 },
    170: { id: 170, name: 'Minecart',        maxStack: 1,  tool: null,      speed: 1.0, tier: 2 },
    171: { id: 171, name: 'Leather',         maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    172: { id: 172, name: 'Gold Ingot',      maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    173: { id: 173, name: 'Glass Bottle',    maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    174: { id: 174, name: 'Water Bottle',    maxStack: 16, tool: null,      speed: 1.0, tier: 0 },
    175: { id: 175, name: 'Nether Wart',     maxStack: 64, tool: null,      speed: 1.0, tier: 0, plantable: 90 },
    176: { id: 176, name: 'Blaze Rod',       maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    177: { id: 177, name: 'Blaze Powder',    maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    178: { id: 178, name: 'Ender Pearl',     maxStack: 16, tool: null,      speed: 1.0, tier: 0 },
    179: { id: 179, name: 'Eye of Ender',    maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    180: { id: 180, name: 'Speed Potion',    maxStack: 1,  tool: null,      speed: 1.0, tier: 2, effect: 'speed', duration: 60 },
    181: { id: 181, name: 'Regen Potion',    maxStack: 1,  tool: null,      speed: 1.0, tier: 2, effect: 'regen', duration: 30 },
    182: { id: 182, name: 'Fire Res Potion', maxStack: 1,  tool: null,      speed: 1.0, tier: 2, effect: 'fire_res', duration: 90 },
    183: { id: 183, name: 'Night Vision Pot',maxStack: 1,  tool: null,      speed: 1.0, tier: 2, effect: 'night_vision', duration: 90 },
    184: { id: 184, name: 'Poison Potion',   maxStack: 1,  tool: null,      speed: 1.0, tier: 1, effect: 'poison', duration: 15 },
    185: { id: 185, name: 'Golden Apple',    maxStack: 64, tool: null,      speed: 1.0, tier: 3, food: 6, effect: 'regen', duration: 15 },
    186: { id: 186, name: 'Ghast Tear',      maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    187: { id: 187, name: 'Spider Eye',      maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    188: { id: 188, name: 'Magma Cream',     maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    189: { id: 189, name: 'Golden Carrot',   maxStack: 64, tool: null,      speed: 1.0, tier: 0, food: 6 },
    // Phase 2 & 3 Items [300..323]
    300: { id: 300, name: 'Netherite Scrap',      maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    301: { id: 301, name: 'Netherite Ingot',      maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    302: { id: 302, name: 'Netherite Pickaxe',    maxStack: 1,  tool: 'pickaxe', speed: 12.0, tier: 4, damage: 6 },
    303: { id: 303, name: 'Netherite Axe',        maxStack: 1,  tool: 'axe',     speed: 12.0, tier: 4, damage: 9 },
    304: { id: 304, name: 'Netherite Shovel',     maxStack: 1,  tool: 'shovel',  speed: 12.0, tier: 4, damage: 5 },
    305: { id: 305, name: 'Netherite Sword',      maxStack: 1,  tool: 'sword',   speed: 12.0, tier: 4, damage: 9 },
    306: { id: 306, name: 'Netherite Helmet',     maxStack: 1,  armorSlot: 'head',  defense: 4 },
    307: { id: 307, name: 'Netherite Chestplate', maxStack: 1,  armorSlot: 'chest', defense: 9 },
    308: { id: 308, name: 'Netherite Leggings',   maxStack: 1,  armorSlot: 'legs',  defense: 7 },
    309: { id: 309, name: 'Netherite Boots',      maxStack: 1,  armorSlot: 'feet',  defense: 4 },
    310: { id: 310, name: 'Elytra',               maxStack: 1,  armorSlot: 'chest', defense: 1, elytra: true },
    311: { id: 311, name: 'Firework Rocket',      maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    312: { id: 312, name: 'Shulker Shell',        maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    313: { id: 313, name: 'Nether Star',          maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    314: { id: 314, name: 'Milk Bucket',          maxStack: 1,  tool: null,      speed: 1.0, tier: 0 },
    315: { id: 315, name: 'Splash Healing Potion', maxStack: 1, splashPotion: 'heal' },
    316: { id: 316, name: 'Splash Poison Potion',  maxStack: 1, splashPotion: 'poison' },
    317: { id: 317, name: 'Compass',              maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    318: { id: 318, name: 'Clock',                maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    319: { id: 319, name: 'Map',                  maxStack: 64, tool: null,      speed: 1.0, tier: 0 },
    320: { id: 320, name: 'Music Disc - Calm',    maxStack: 1,  musicDisc: true },
    321: { id: 321, name: 'Music Disc - Nether',  maxStack: 1,  musicDisc: true },
    322: { id: 322, name: 'Music Disc - Chiptune', maxStack: 1, musicDisc: true },
    323: { id: 323, name: 'Cherry Sapling',       maxStack: 64, tool: null,      speed: 1.0, tier: 0 }
  };

  const SMITHING_UPGRADES = {
    113: 302,
    128: 303,
    129: 304,
    120: 305,
    144: 306,
    145: 307,
    150: 308,
    151: 309
  };

  const BREW_RECIPES = {
    167: 180, // Sugar -> Speed Potion
    186: 181, // Ghast Tear -> Regen Potion
    188: 182, // Magma Cream -> Fire Res Potion
    189: 183, // Golden Carrot -> Night Vision Potion
    187: 184  // Spider Eye -> Poison Potion
  };

  const SMELT_RECIPES = {
    122: { out: 123, count: 1 },
    124: { out: 125, count: 1 },
    157: { out: 158, count: 1 },
    160: { out: 166, count: 1 },
    164: { out: 165, count: 1 },
    33:  { out: 103, count: 1 },
    99:  { out: 172, count: 1 },
    10:  { out: 9,   count: 1 },
    4:   { out: 3,   count: 1 },
    6:   { out: 102, count: 1 },
    19:  { out: 102, count: 1 },
    46:  { out: 102, count: 1 },
    87:  { out: 102, count: 1 },
    218: { out: 102, count: 1 },
    21:  { out: 8,   count: 1 },
    200: { out: 300, count: 1 }
  };

  const FUEL_VALUES = {
    102: 8, 5: 2, 17: 2, 18: 2, 6: 3, 19: 3, 46: 3, 87: 3, 101: 1, 35: 2, 38: 2, 40: 1, 42: 2, 44: 2, 155: 40, 176: 12
  };

  function getItemDef(id) {
    if (!id) return null;
    if (BLOCKS[id]) return BLOCKS[id];
    return ITEMS[id] || null;
  }

  function computeBreakInfo(blockId, heldItemId) {
    const b = BLOCKS[blockId];
    if (!b || b.id === 0) return { duration: 0, canHarvest: false, dropId: 0 };
    if (b.hardness < 0) return { duration: Infinity, canHarvest: false, dropId: 0 };
    if (b.hardness <= 0.1) return { duration: 0.08, canHarvest: true, dropId: b.dropId || 0 };
    const held = getItemDef(heldItemId);
    const canHarvest = !b.requiresPickaxe || Boolean(held && held.tool === 'pickaxe');
    const baseMult = canHarvest ? 1.5 : 5.0;
    const speed = (held && held.tool && held.tool === b.tool) ? (held.speed || 1.0) : 1.0;
    const duration = Math.max(0.08, (b.hardness * baseMult) / speed);
    return { duration, canHarvest, dropId: b.dropId || 0 };
  }

  const RECIPES = [
    { out: 5,   count: 4, in: [[6, 1]] },
    { out: 17,  count: 4, in: [[19, 1]] },
    { out: 101, count: 4, in: [[5, 2]] },
    { out: 101, count: 4, in: [[17, 2]] },
    { out: 35,  count: 1, in: [[5, 4]] },
    { out: 110, count: 1, in: [[5, 3], [101, 2]] },
    { out: 111, count: 1, in: [[4, 3], [101, 2]] },
    { out: 112, count: 1, in: [[103, 3], [101, 2]] },
    { out: 113, count: 1, in: [[104, 3], [101, 2]] },
    { out: 114, count: 1, in: [[5, 3], [101, 2]] },
    { out: 115, count: 1, in: [[4, 3], [101, 2]] },
    { out: 116, count: 1, in: [[5, 1], [101, 2]] },
    { out: 117, count: 1, in: [[4, 1], [101, 2]] },
    { out: 118, count: 1, in: [[5, 2], [101, 1]] },
    { out: 119, count: 1, in: [[4, 2], [101, 1]] },
    { out: 120, count: 1, in: [[104, 2], [101, 1]] },
    { out: 16,  count: 4, in: [[4, 4]] },
    { out: 22,  count: 1, in: [[10, 4]] },
    { out: 9,   count: 2, in: [[10, 1], [102, 1]] },
    { out: 24,  count: 2, in: [[102, 2], [9, 2]] },
    { out: 8,   count: 4, in: [[21, 4]] },
    { out: 26,  count: 1, in: [[104, 9]] },
    { out: 36,  count: 4, in: [[102, 1], [101, 1]] },
    { out: 37,  count: 1, in: [[4, 8]] },
    { out: 38,  count: 1, in: [[5, 8]] },
    { out: 39,  count: 1, in: [[30, 3], [5, 3]] },
    { out: 40,  count: 6, in: [[5, 3]] },
    { out: 41,  count: 4, in: [[4, 6]] },
    { out: 42,  count: 3, in: [[5, 6]] },
    { out: 44,  count: 3, in: [[5, 4], [101, 2]] },
    { out: 48,  count: 6, in: [[4, 3]] },
    { out: 18,  count: 4, in: [[46, 1]] },
    { out: 127, count: 1, in: [[103, 2], [101, 1]] },
    { out: 128, count: 1, in: [[103, 3], [101, 2]] },
    { out: 129, count: 1, in: [[103, 1], [101, 2]] },
    { out: 126, count: 1, in: [[131, 3]] },
    { out: 132, count: 1, in: [[5, 2], [101, 2]] },
    { out: 133, count: 1, in: [[103, 2], [101, 2]] },
    { out: 134, count: 1, in: [[101, 3], [30, 1]] },
    { out: 135, count: 4, in: [[101, 1], [103, 1]] },
    { out: 136, count: 1, in: [[103, 1], [20, 1]] },
    { out: 57,  count: 1, in: [[101, 1], [4, 1]] },
    { out: 59,  count: 1, in: [[5, 2]] },
    { out: 60,  count: 1, in: [[24, 1], [137, 4]] },
    { out: 140, count: 1, in: [[30, 5]] },
    { out: 141, count: 1, in: [[30, 8]] },
    { out: 142, count: 1, in: [[103, 5]] },
    { out: 143, count: 1, in: [[103, 8]] },
    { out: 144, count: 1, in: [[104, 5]] },
    { out: 145, count: 1, in: [[104, 8]] },
    { out: 146, count: 1, in: [[30, 7]] },
    { out: 147, count: 1, in: [[30, 4]] },
    { out: 148, count: 1, in: [[103, 7]] },
    { out: 149, count: 1, in: [[103, 4]] },
    { out: 150, count: 1, in: [[104, 7]] },
    { out: 151, count: 1, in: [[104, 4]] },
    { out: 152, count: 1, in: [[5, 6], [103, 1]] },
    { out: 66,  count: 3, in: [[101, 7]] },
    { out: 67,  count: 1, in: [[138, 5], [10, 4]] },
    { out: 68,  count: 1, in: [[23, 4], [104, 2], [5, 1]] },
    { out: 69,  count: 1, in: [[103, 7]] },
    { out: 70,  count: 1, in: [[5, 6], [101, 3]] },
    { out: 153, count: 1, in: [[103, 3]] },
    { out: 156, count: 1, in: [[5, 5]] },
    { out: 74,  count: 2, in: [[5, 6]] },
    { out: 75,  count: 1, in: [[3, 1]] },
    { out: 76,  count: 3, in: [[5, 6], [101, 1]] },
    { out: 83,  count: 16,in: [[103, 6], [101, 1]] },
    { out: 84,  count: 1, in: [[137, 1], [101, 1]] },
    { out: 85,  count: 1, in: [[5, 3], [4, 4], [103, 1], [137, 1]] },
    { out: 162, count: 1, in: [[101, 3], [30, 2]] },
    { out: 167, count: 1, in: [[79, 1]] },
    { out: 168, count: 1, in: [[80, 1], [167, 1]] },
    { out: 169, count: 1, in: [[171, 3], [103, 2]] },
    { out: 170, count: 1, in: [[103, 5]] },
    { out: 89,  count: 1, in: [[176, 1], [4, 3]] },
    { out: 91,  count: 4, in: [[62, 4]] },
    { out: 92,  count: 3, in: [[91, 6]] },
    { out: 173, count: 3, in: [[9, 3]] },
    { out: 177, count: 2, in: [[176, 1]] },
    { out: 179, count: 1, in: [[178, 1], [177, 1]] },
    { out: 185, count: 1, in: [[121, 1], [172, 8]] },
    { out: 188, count: 1, in: [[177, 1], [167, 1]] },
    { out: 189, count: 1, in: [[163, 1], [172, 8]] },
    { out: 5,   count: 4, in: [[218, 1]] },
    { out: 301, count: 1, in: [[300, 4], [172, 4]] },
    { out: 201, count: 1, in: [[5, 4], [103, 2]] },
    { out: 202, count: 1, in: [[312, 2], [38, 1]] },
    { out: 203, count: 1, in: [[9, 5], [23, 3], [313, 1]] },
    { out: 311, count: 3, in: [[138, 1], [168, 1]] },
    { out: 315, count: 1, in: [[181, 1], [138, 1]] },
    { out: 316, count: 1, in: [[184, 1], [138, 1]] },
    { out: 206, count: 1, in: [[36, 1], [103, 2]] },
    { out: 207, count: 1, in: [[101, 3], [102, 1], [6, 3]] },
    { out: 208, count: 16,in: [[9, 6]] },
    { out: 209, count: 16,in: [[103, 6]] },
    { out: 210, count: 1, in: [[23, 8], [179, 1]] },
    { out: 211, count: 1, in: [[103, 1], [3, 3]] },
    { out: 212, count: 1, in: [[5, 8], [104, 1]] },
    { out: 213, count: 1, in: [[84, 2], [137, 1], [3, 3]] },
    { out: 214, count: 1, in: [[103, 5], [38, 1]] },
    { out: 215, count: 1, in: [[4, 7], [134, 1], [137, 1]] },
    { out: 216, count: 6, in: [[172, 6], [101, 1], [137, 1]] },
    { out: 317, count: 1, in: [[103, 4], [137, 1]] },
    { out: 318, count: 1, in: [[172, 4], [137, 1]] },
    { out: 319, count: 1, in: [[168, 8], [317, 1]] }
  ];

  // Canonical shaped patterns [w, h, cells] (row-major, 0 = empty) for real 2x2 / 3x3 crafting grid
  const SHAPED_CRAFTING = [
    { out: 101, count: 4, w: 1, h: 2, p: [5, 5] },
    { out: 101, count: 4, w: 1, h: 2, p: [17, 17] },
    { out: 101, count: 4, w: 1, h: 2, p: [18, 18] },
    { out: 35,  count: 1, w: 2, h: 2, p: [5,5, 5,5] },
    { out: 35,  count: 1, w: 2, h: 2, p: [17,17, 17,17] },
    { out: 36,  count: 4, w: 1, h: 2, p: [102, 101] },
    { out: 16,  count: 4, w: 2, h: 2, p: [4,4, 4,4] },
    { out: 22,  count: 1, w: 2, h: 2, p: [10,10, 10,10] },
    { out: 8,   count: 4, w: 2, h: 2, p: [21,21, 21,21] },
    { out: 57,  count: 1, w: 1, h: 2, p: [101, 4] },
    { out: 59,  count: 1, w: 2, h: 1, p: [5, 5] },
    // Tools & Weapons (3x3)
    { out: 110, count: 1, w: 3, h: 3, p: [5,5,5, 0,101,0, 0,101,0] },
    { out: 111, count: 1, w: 3, h: 3, p: [4,4,4, 0,101,0, 0,101,0] },
    { out: 112, count: 1, w: 3, h: 3, p: [103,103,103, 0,101,0, 0,101,0] },
    { out: 113, count: 1, w: 3, h: 3, p: [104,104,104, 0,101,0, 0,101,0] },
    { out: 114, count: 1, w: 2, h: 3, p: [5,5, 5,101, 0,101], mirror: true },
    { out: 115, count: 1, w: 2, h: 3, p: [4,4, 4,101, 0,101], mirror: true },
    { out: 128, count: 1, w: 2, h: 3, p: [103,103, 103,101, 0,101], mirror: true },
    { out: 116, count: 1, w: 1, h: 3, p: [5, 101, 101] },
    { out: 117, count: 1, w: 1, h: 3, p: [4, 101, 101] },
    { out: 129, count: 1, w: 1, h: 3, p: [103, 101, 101] },
    { out: 118, count: 1, w: 1, h: 3, p: [5, 5, 101] },
    { out: 119, count: 1, w: 1, h: 3, p: [4, 4, 101] },
    { out: 127, count: 1, w: 1, h: 3, p: [103, 103, 101] },
    { out: 120, count: 1, w: 1, h: 3, p: [104, 104, 101] },
    { out: 132, count: 1, w: 2, h: 3, p: [5,5, 0,101, 0,101], mirror: true },
    { out: 133, count: 1, w: 2, h: 3, p: [103,103, 0,101, 0,101], mirror: true },
    // Stations & Building (3x3)
    { out: 37,  count: 1, w: 3, h: 3, p: [4,4,4, 4,0,4, 4,4,4] },
    { out: 38,  count: 1, w: 3, h: 3, p: [5,5,5, 5,0,5, 5,5,5] },
    { out: 26,  count: 1, w: 3, h: 3, p: [104,104,104, 104,104,104, 104,104,104] },
    { out: 39,  count: 1, w: 3, h: 2, p: [30,30,30, 5,5,5] },
    { out: 40,  count: 6, w: 3, h: 1, p: [5,5,5] },
    { out: 48,  count: 6, w: 3, h: 1, p: [4,4,4] },
    { out: 41,  count: 4, w: 3, h: 3, p: [4,0,0, 4,4,0, 4,4,4], mirror: true },
    { out: 42,  count: 3, w: 2, h: 3, p: [5,5, 5,5, 5,5] },
    { out: 44,  count: 3, w: 3, h: 2, p: [5,101,5, 5,101,5] },
    { out: 126, count: 1, w: 3, h: 1, p: [131,131,131] },
    { out: 134, count: 1, w: 3, h: 3, p: [0,101,30, 101,0,30, 0,101,30], mirror: true },
    { out: 135, count: 4, w: 1, h: 2, p: [103, 101] },
    { out: 60,  count: 1, w: 3, h: 3, p: [0,137,0, 137,24,137, 0,137,0] },
    { out: 24,  count: 2, w: 2, h: 2, p: [102,9, 9,102] },
    // Armor & Shield (3x3)
    { out: 140, count: 1, w: 3, h: 2, p: [30,30,30, 30,0,30] },
    { out: 141, count: 1, w: 3, h: 3, p: [30,0,30, 30,30,30, 30,30,30] },
    { out: 146, count: 1, w: 3, h: 3, p: [30,30,30, 30,0,30, 30,0,30] },
    { out: 147, count: 1, w: 3, h: 2, p: [30,0,30, 30,0,30] },
    { out: 142, count: 1, w: 3, h: 2, p: [103,103,103, 103,0,103] },
    { out: 143, count: 1, w: 3, h: 3, p: [103,0,103, 103,103,103, 103,103,103] },
    { out: 148, count: 1, w: 3, h: 3, p: [103,103,103, 103,0,103, 103,0,103] },
    { out: 149, count: 1, w: 3, h: 2, p: [103,0,103, 103,0,103] },
    { out: 144, count: 1, w: 3, h: 2, p: [104,104,104, 104,0,104] },
    { out: 145, count: 1, w: 3, h: 3, p: [104,0,104, 104,104,104, 104,104,104] },
    { out: 150, count: 1, w: 3, h: 3, p: [104,104,104, 104,0,104, 104,0,104] },
    { out: 151, count: 1, w: 3, h: 2, p: [104,0,104, 104,0,104] },
    { out: 152, count: 1, w: 3, h: 3, p: [5,103,5, 5,5,5, 0,5,0] },
    { out: 66,  count: 3, w: 3, h: 3, p: [101,0,101, 101,101,101, 101,0,101] },
    { out: 67,  count: 1, w: 3, h: 3, p: [138,10,138, 10,138,10, 138,10,138] },
    { out: 68,  count: 1, w: 3, h: 3, p: [0,5,0, 104,23,104, 23,23,23] },
    { out: 69,  count: 1, w: 3, h: 3, p: [103,103,103, 0,103,0, 103,103,103] },
    { out: 70,  count: 1, w: 3, h: 3, p: [5,5,5, 101,101,101, 5,5,5] },
    { out: 153, count: 1, w: 3, h: 2, p: [103,0,103, 0,103,0] },
    { out: 156, count: 1, w: 3, h: 2, p: [5,0,5, 5,5,5] },
    { out: 74,  count: 2, w: 3, h: 2, p: [5,5,5, 5,5,5] },
    { out: 76,  count: 3, w: 3, h: 3, p: [5,5,5, 5,5,5, 0,101,0] },
    { out: 83,  count: 16,w: 3, h: 3, p: [103,0,103, 103,101,103, 103,0,103] },
    { out: 84,  count: 1, w: 1, h: 2, p: [137, 101] },
    { out: 85,  count: 1, w: 3, h: 3, p: [5,5,5, 4,103,4, 4,137,4] },
    { out: 162, count: 1, w: 3, h: 3, p: [0,0,101, 0,101,30, 101,0,30], mirror: true },
    { out: 170, count: 1, w: 3, h: 2, p: [103,0,103, 103,103,103] },
    { out: 201, count: 1, w: 2, h: 3, p: [103,103, 5,5, 5,5] },
    { out: 202, count: 1, w: 1, h: 3, p: [312, 38, 312] },
    { out: 203, count: 1, w: 3, h: 3, p: [9,9,9, 9,313,9, 23,23,23] },
    { out: 206, count: 1, w: 1, h: 3, p: [103, 36, 103] },
    { out: 207, count: 1, w: 3, h: 3, p: [0,101,0, 101,102,101, 6,6,6] },
    { out: 208, count: 16,w: 3, h: 2, p: [9,9,9, 9,9,9] },
    { out: 209, count: 16,w: 3, h: 2, p: [103,103,103, 103,103,103] },
    { out: 210, count: 1, w: 3, h: 3, p: [23,23,23, 23,179,23, 23,23,23] },
    { out: 211, count: 1, w: 3, h: 2, p: [0,103,0, 3,3,3] },
    { out: 212, count: 1, w: 3, h: 3, p: [5,5,5, 5,104,5, 5,5,5] },
    { out: 213, count: 1, w: 3, h: 2, p: [84,137,84, 3,3,3] },
    { out: 214, count: 1, w: 3, h: 3, p: [103,0,103, 103,38,103, 0,103,0] },
    { out: 215, count: 1, w: 3, h: 3, p: [4,4,4, 4,134,4, 4,137,4] },
    { out: 216, count: 6, w: 3, h: 3, p: [172,0,172, 172,101,172, 172,137,172] },
    { out: 317, count: 1, w: 3, h: 3, p: [0,103,0, 103,137,103, 0,103,0] },
    { out: 318, count: 1, w: 3, h: 3, p: [0,172,0, 172,137,172, 0,172,0] },
    { out: 319, count: 1, w: 3, h: 3, p: [168,168,168, 168,317,168, 168,168,168] }
  ];

  function matchCraftingGrid(cells, gridSize = 2) {
    let minX = gridSize, minY = gridSize, maxX = -1, maxY = -1;
    const items = [];
    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        const s = cells[y * gridSize + x];
        if (s && s.id > 0 && s.count > 0) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          items.push(s.id);
        }
      }
    }
    if (items.length === 0) return null;

    // 1. Shapeless fast recipes (single/pair conversions)
    if (items.length === 1) {
      if (items[0] === 6)  return { out: 5, count: 4 };
      if (items[0] === 19) return { out: 17, count: 4 };
      if (items[0] === 46) return { out: 18, count: 4 };
      if (items[0] === 87) return { out: 5, count: 4 };
      if (items[0] === 218) return { out: 5, count: 4 };
      if (items[0] === 176) return { out: 177, count: 2 };
      if (items[0] === 3)  return { out: 75, count: 1 };
      if (items[0] === 79) return { out: 167, count: 1 };
    }
    if (items.length === 2) {
      const a = items[0], b = items[1];
      if ((a === 10 && b === 102) || (a === 102 && b === 10)) return { out: 9, count: 2 };
      if ((a === 103 && b === 20) || (a === 20 && b === 103)) return { out: 136, count: 1 };
      if ((a === 80 && b === 167) || (a === 167 && b === 80)) return { out: 168, count: 1 };
      if ((a === 178 && b === 177) || (a === 177 && b === 178)) return { out: 179, count: 1 };
      if ((a === 177 && b === 167) || (a === 167 && b === 177)) return { out: 188, count: 1 };
      if ((a === 138 && b === 168) || (a === 168 && b === 138)) return { out: 311, count: 3 };
      if ((a === 181 && b === 138) || (a === 138 && b === 181)) return { out: 315, count: 1 };
      if ((a === 184 && b === 138) || (a === 138 && b === 184)) return { out: 316, count: 1 };
    }
    if (items.length === 8) {
      let s300 = 0, g172 = 0;
      for (const id of items) { if (id === 300) s300++; else if (id === 172) g172++; }
      if (s300 === 4 && g172 === 4) return { out: 301, count: 1 };
    }

    // 2. Shaped bounding-box exact match (supports mirror for tools)
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    for (let i = 0; i < SHAPED_CRAFTING.length; i++) {
      const sh = SHAPED_CRAFTING[i];
      if (sh.w !== bw || sh.h !== bh) continue;
      let ok = true;
      for (let py = 0; py < bh && ok; py++) {
        for (let px = 0; px < bw; px++) {
          const cid = cells[(minY + py) * gridSize + (minX + px)]?.id || 0;
          if (cid !== sh.p[py * bw + px]) { ok = false; break; }
        }
      }
      if (ok) return { out: sh.out, count: sh.count };
      if (sh.mirror) {
        let mOk = true;
        for (let py = 0; py < bh && mOk; py++) {
          for (let px = 0; px < bw; px++) {
            const cid = cells[(minY + py) * gridSize + (minX + (bw - 1 - px))]?.id || 0;
            if (cid !== sh.p[py * bw + px]) { mOk = false; break; }
          }
        }
        if (mOk) return { out: sh.out, count: sh.count };
      }
    }
    return null;
  }

  const HOTBAR_BLOCKS = [1, 2, 3, 4, 5, 6, 8, 9, 36];
  const INVENTORY_BLOCKS = [
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    11, 13, 14, 15, 16, 17, 18, 19, 20, 21,
    22, 23, 24, 25, 26, 27, 28, 29, 30, 31,
    32, 33, 34, 35, 36, 37, 38, 39, 40, 41,
    42, 44, 45, 46, 47, 48, 49, 50, 54, 55,
    57, 59, 60, 62, 63, 64, 65, 66, 67, 68,
    69, 70, 71, 72, 73, 74, 75, 76, 79, 80, 81, 82, 83, 84, 85, 87,
    88, 89, 91, 92, 93, 97, 98, 99,
    200, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211,
    212, 213, 214, 215, 216, 218, 219, 220, 221, 222
  ];

  function hash2(x, z, seed) {
    let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  }

  function hash3(x, y, z, seed) {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 1442695041) ^ Math.imul(z, 668265263) ^ (seed | 0);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  }

  function smooth(t) {
    return t * t * (3 - 2 * t);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function valueNoise2d(x, z, seed) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = smooth(x - ix);
    const fz = smooth(z - iz);
    const n00 = (hash2(ix, iz, seed) / 4294967295) * 2 - 1;
    const n10 = (hash2(ix + 1, iz, seed) / 4294967295) * 2 - 1;
    const n01 = (hash2(ix, iz + 1, seed) / 4294967295) * 2 - 1;
    const n11 = (hash2(ix + 1, iz + 1, seed) / 4294967295) * 2 - 1;
    return lerp(lerp(n00, n10, fx), lerp(n01, n11, fx), fz);
  }

  function fbm2d(x, z, seed, octaves) {
    let sum = 0;
    let amp = 0.55;
    let freq = 1.0;
    for (let i = 0; i < octaves; i++) {
      sum += valueNoise2d(x * freq, z * freq, (seed + i * 97) | 0) * amp;
      freq *= 2.05;
      amp *= 0.48;
    }
    return sum;
  }

  function caveNoise(x, y, z, seed) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = smooth(x - ix);
    const fy = smooth(y - iy);
    const fz = smooth(z - iz);
    const inv = 1 / 4294967295;
    const x00 = lerp(hash3(ix, iy, iz, seed) * inv, hash3(ix + 1, iy, iz, seed) * inv, fx);
    const x10 = lerp(hash3(ix, iy + 1, iz, seed) * inv, hash3(ix + 1, iy + 1, iz, seed) * inv, fx);
    const x01 = lerp(hash3(ix, iy, iz + 1, seed) * inv, hash3(ix + 1, iy, iz + 1, seed) * inv, fx);
    const x11 = lerp(hash3(ix, iy + 1, iz + 1, seed) * inv, hash3(ix + 1, iy + 1, iz + 1, seed) * inv, fx);
    return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz);
  }

  // Shared zero-allocation BFS queues for chunk light & bounded water flow
  const LIGHT_QUEUE = new Int32Array(32768);
  const FLOW_QUEUE = new Int32Array(256);

  class VoxelWorld {
    constructor(seed, initialEdits = {}, netherEdits = {}, dimension = 'overworld', opts = {}) {
      this.seed = seed | 0;
      this.dimension = dimension === 'nether' ? 'nether' : (dimension === 'end' ? 'end' : 'overworld');
      this.worldType = opts && opts.worldType === 'superflat' ? 'superflat' : 'default';
      this.weather = opts && opts.weather === 'rain' ? 'rain' : 'clear';
      this.chunks = new Map();
      this.editsByDim = { overworld: new Map(), nether: new Map(), end: new Map() };
      this.metaEditsByDim = { overworld: new Map(), nether: new Map(), end: new Map() };
      this.chunkEdits = this.editsByDim[this.dimension];
      this.chunkMetaEdits = this.metaEditsByDim[this.dimension];
      this.allEdits = {};
      this.allNetherEdits = {};
      this.allEndEdits = {};
      this.allMetaEdits = {};
      this.allNetherMetaEdits = {};
      this.allEndMetaEdits = {};
      this.pendingDirty = new Set();
      this.dayTime = 6000;
      this.remoteOnly = false;
      this._activePlates = new Set();
      this._worker = null;
      this._inFlight = new Set();
      this._lastStreamCx = null;
      this._lastStreamCz = null;
      this._lastStreamRd = -1;
      this._missingComplete = false;

      for (const [k, v] of Object.entries(initialEdits || {})) {
        const parts = k.split(',');
        if (parts.length === 3) {
          this.recordEdit(parts[0] | 0, parts[1] | 0, parts[2] | 0, v | 0, 'overworld');
        }
      }
      for (const [k, v] of Object.entries(netherEdits || {})) {
        const parts = k.split(',');
        if (parts.length === 3) {
          this.recordEdit(parts[0] | 0, parts[1] | 0, parts[2] | 0, v | 0, 'nether');
        }
      }
      for (const [k, v] of Object.entries(opts?.endEdits || {})) {
        const parts = k.split(',');
        if (parts.length === 3) this.recordEdit(parts[0] | 0, parts[1] | 0, parts[2] | 0, v | 0, 'end');
      }
      for (const [k, v] of Object.entries(opts?.metaEdits || {})) {
        const parts = k.split(',');
        if (parts.length === 3) this.recordMetaEdit(parts[0] | 0, parts[1] | 0, parts[2] | 0, v | 0, 'overworld');
      }
      for (const [k, v] of Object.entries(opts?.netherMetaEdits || {})) {
        const parts = k.split(',');
        if (parts.length === 3) this.recordMetaEdit(parts[0] | 0, parts[1] | 0, parts[2] | 0, v | 0, 'nether');
      }
      for (const [k, v] of Object.entries(opts?.endMetaEdits || {})) {
        const parts = k.split(',');
        if (parts.length === 3) this.recordMetaEdit(parts[0] | 0, parts[1] | 0, parts[2] | 0, v | 0, 'end');
      }
    }

    static chunkKey(cx, cz) {
      return `${cx},${cz}`;
    }

    attachWorker(url = '/chunk-worker.js') {
      if (this.remoteOnly || typeof global.Worker !== 'function' || this._worker) return;
      try {
        const w = new global.Worker(url);
        w.onmessage = (ev) => {
          const msg = ev.data;
          if (!msg || msg.type !== 'chunk') return;
          const ck = VoxelWorld.chunkKey(msg.cx, msg.cz);
          this._inFlight.delete(ck);
          if (msg.dim && msg.dim !== this.dimension) return;
          this.acceptWorkerChunk(msg.cx, msg.cz, msg.data, msg.light, msg.maxY, msg.meta);
        };
        w.onerror = () => {
          this.detachWorker();
        };
        this._worker = w;
        w.postMessage({
          type: 'init',
          seed: this.seed,
          dimension: this.dimension,
          worldType: this.worldType,
          edits: this.allEdits,
          netherEdits: this.allNetherEdits,
          endEdits: this.allEndEdits,
          metaEdits: this.allMetaEdits,
          netherMetaEdits: this.allNetherMetaEdits,
          endMetaEdits: this.allEndMetaEdits
        });
      } catch {
        this._worker = null;
      }
    }

    detachWorker() {
      if (this._worker) {
        try { this._worker.terminate(); } catch {}
        this._worker = null;
      }
      this._inFlight.clear();
    }

    acceptWorkerChunk(cx, cz, dataBuf, lightBuf, maxY, metaBuf = null) {
      const ck = VoxelWorld.chunkKey(cx, cz);
      const data = dataBuf instanceof Uint8Array ? dataBuf : new Uint8Array(dataBuf);
      const light = lightBuf instanceof Uint8Array ? lightBuf : new Uint8Array(lightBuf);
      const meta = metaBuf ? (metaBuf instanceof Uint8Array ? metaBuf : new Uint8Array(metaBuf)) : new Uint8Array((CHUNK_W * CHUNK_H * CHUNK_W) >> 1);
      const edits = this.chunkEdits.get(ck);
      let topY = maxY | 0;
      if (edits) {
        for (const [idx, blockId] of edits.entries()) {
          data[idx] = blockId;
          const ey = idx >>> 8;
          if (blockId !== 0 && ey > topY) topY = ey;
        }
      }
      const mEdits = this.chunkMetaEdits.get(ck);
      if (mEdits) {
        for (const [idx, mv] of mEdits.entries()) {
          const byteIdx = idx >> 1;
          meta[byteIdx] = (idx & 1) ? ((meta[byteIdx] & 0x0f) | ((mv & 0xf) << 4)) : ((meta[byteIdx] & 0xf0) | (mv & 0xf));
        }
      }
      const chunk = { cx, cz, data, meta, maxY: Math.max(1, topY), light };
      this.chunks.set(ck, chunk);
      if (edits) this.computeChunkLight(chunk);
      this.markDirtyWithNeighbors(cx, cz);
      return chunk;
    }

    setDimension(dim) {
      const next = dim === 'nether' ? 'nether' : (dim === 'end' ? 'end' : 'overworld');
      if (next === this.dimension) return;
      this.dimension = next;
      this.chunkEdits = this.editsByDim[next];
      this.chunkMetaEdits = this.metaEditsByDim[next];
      this.chunks.clear();
      this.pendingDirty.clear();
      this._inFlight.clear();
      this._missingComplete = false;
      this._lastStreamCx = null;
      this._lastStreamCz = null;
      if (this._worker) {
        this._worker.postMessage({ type: 'dimension', dimension: next });
      }
    }

    getBiome(wx, wz) {
      if (this.dimension === 'nether') return 'nether';
      if (this.dimension === 'end') return 'end';
      if (this.worldType === 'superflat') return 'plains';
      const temp = valueNoise2d(wx * 0.0042, wz * 0.0042, this.seed + 1011);
      const humid = valueNoise2d(wx * 0.0042, wz * 0.0042, this.seed + 2029);
      const ridge = valueNoise2d(wx * 0.0065, wz * 0.0065, this.seed + 3037);
      if (ridge > 0.42) return 'mountains';
      if (temp > 0.32 && humid < -0.16) return 'badlands';
      if (temp > -0.02 && temp < 0.24 && humid > 0.14 && ridge > 0.16) return 'cherry_grove';
      if (temp > 0.22 && humid > 0.24) return 'jungle';
      if (temp <= 0.22 && temp > -0.10 && humid > 0.24) return 'swamp';
      if (temp > 0.28 && humid >= -0.16 && humid <= 0.08) return 'savanna';
      if (temp > 0.20 && humid < 0.08) return 'desert';
      if (temp < -0.25) return 'taiga';
      if (humid > 0.14) return 'forest';
      return 'plains';
    }

    getSurfaceHeight(wx, wz, biome) {
      if (this.dimension === 'end') return 50;
      if (this.dimension === 'nether') {
        const c = fbm2d(wx * 0.018, wz * 0.018, this.seed + 666, 2);
        return Math.max(26, Math.min(58, Math.round(36 + c * 16)));
      }
      if (this.worldType === 'superflat') return 4;
      const bio = biome || this.getBiome(wx, wz);
      const c = fbm2d(wx * 0.011, wz * 0.011, this.seed, 3);
      const h = fbm2d(wx * 0.036, wz * 0.036, this.seed + 131, 3);
      const d = valueNoise2d(wx * 0.09, wz * 0.09, this.seed + 313);
      let base = 32 + c * 18 + h * 9 + d * 2.5;
      if (bio === 'desert' || bio === 'savanna') base = 31 + c * 7 + h * 3.5 + d * 1.2;
      else if (bio === 'badlands') base = 35 + Math.abs(c) * 14 + h * 4 + d;
      else if (bio === 'swamp') base = 28 + c * 3.5 + h * 2.5;
      else if (bio === 'jungle' || bio === 'cherry_grove') base = 33 + c * 14 + h * 8 + d * 2;
      else if (bio === 'mountains') base = 44 + Math.abs(c) * 24 + h * 12 + d * 3;
      else if (bio === 'taiga') base = 34 + c * 16 + h * 8 + d * 2;
      return Math.max(6, Math.min(88, Math.round(base)));
    }

    getStrongholdCoords() {
      return { x: 104, y: 17, z: 104 };
    }

    findSafeSpawn() {
      if (this.dimension === 'end') {
        return { x: 0.5, y: 55.5, z: 4.5 };
      }
      if (this.dimension === 'nether') {
        const h = Math.max(28, this.getSurfaceHeight(8, 8, 'nether'));
        return { x: 8.5, y: h + 1.2, z: 8.5 };
      }
      if (this.worldType === 'superflat') {
        return { x: 8.5, y: 5.2, z: 8.5 };
      }
      for (let r = 0; r <= 48; r += 4) {
        for (let dx = -r; dx <= r; dx += 4) {
          for (let dz = -r; dz <= r; dz += 4) {
            const wx = 8 + dx;
            const wz = 8 + dz;
            const h = this.getSurfaceHeight(wx, wz);
            if (h > SEA_LEVEL + 1) {
              return { x: wx + 0.5, y: h + 1.2, z: wz + 0.5 };
            }
          }
        }
      }
      const h = Math.max(SEA_LEVEL + 2, this.getSurfaceHeight(8, 8));
      return { x: 8.5, y: h + 1.2, z: 8.5 };
    }

    recordEdit(wx, wy, wz, blockId, dim = this.dimension) {
      const targetDim = dim === 'nether' ? 'nether' : (dim === 'end' ? 'end' : 'overworld');
      const cx = Math.floor(wx / CHUNK_W);
      const cz = Math.floor(wz / CHUNK_W);
      const ck = VoxelWorld.chunkKey(cx, cz);
      const dimEdits = this.editsByDim[targetDim];
      let map = dimEdits.get(ck);
      if (!map) {
        map = new Map();
        dimEdits.set(ck, map);
      }
      const lx = ((wx % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const lz = ((wz % CHUNK_W) + CHUNK_W) % CHUNK_W;
      map.set((wy << 8) | (lz << 4) | lx, blockId);
      if (targetDim === 'nether') this.allNetherEdits[`${wx},${wy},${wz}`] = blockId;
      else if (targetDim === 'end') this.allEndEdits[`${wx},${wy},${wz}`] = blockId;
      else this.allEdits[`${wx},${wy},${wz}`] = blockId;
    }

    recordMetaEdit(wx, wy, wz, val, dim = this.dimension) {
      const targetDim = dim === 'nether' ? 'nether' : (dim === 'end' ? 'end' : 'overworld');
      const cx = Math.floor(wx / CHUNK_W);
      const cz = Math.floor(wz / CHUNK_W);
      const ck = VoxelWorld.chunkKey(cx, cz);
      const dimMetas = this.metaEditsByDim[targetDim];
      let map = dimMetas.get(ck);
      if (!map) {
        map = new Map();
        dimMetas.set(ck, map);
      }
      const lx = ((wx % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const lz = ((wz % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const mv = val & 0xf;
      map.set((wy << 8) | (lz << 4) | lx, mv);
      const store = targetDim === 'nether' ? this.allNetherMetaEdits : (targetDim === 'end' ? this.allEndMetaEdits : this.allMetaEdits);
      const k = `${wx},${wy},${wz}`;
      if (mv === 0) delete store[k];
      else store[k] = mv;
    }

    computeChunkLight(chunk) {
      const data = chunk.data;
      let light = chunk.light;
      if (!light) {
        light = new Uint8Array(CHUNK_W * CHUNK_H * CHUNK_W);
        chunk.light = light;
      }
      const topLimit = Math.min(CHUNK_H - 1, (chunk.maxY || 64) + 2);
      const fillStart = (topLimit + 1) << 8;
      light.fill(0, 0, fillStart);
      if (fillStart < light.length) light.fill(0xf0, fillStart);

      const q = LIGHT_QUEUE;
      let sTail = 0;
      let bTail = 0;

      // Pass 1: Vertical sky shafts + record block light emitters & cave sky entry points
      for (let lz = 0; lz < 16; lz++) {
        for (let lx = 0; lx < 16; lx++) {
          let sky = 15;
          let hitRoof = false;
          for (let y = topLimit; y >= 0; y--) {
            const idx = (y << 8) | (lz << 4) | lx;
            const id = data[idx];
            if (id !== 0) {
              const b = BLOCKS[id];
              if (b && b.solid && !b.transparent) {
                sky = 0;
                hitRoof = true;
              } else if (b && (id === 7 || id === 47 || id === 88 || b.liquid || id === 9 || id === 31)) {
                sky = sky > 2 ? sky - 2 : 0;
              }
              if (b && b.light > 0) {
                light[idx] = (sky << 4) | (b.light & 0xf);
                if (bTail < 32768) q[32767 - bTail++] = idx;
                continue;
              }
            }
            if (sky > 0) {
              light[idx] = sky << 4;
              // Only enqueue under roofs (leaves/overhangs) or near cave/sea depths
              if (sky > 1 && (hitRoof || y <= 34) && sTail < 32000) {
                q[sTail++] = idx;
              }
            }
          }
        }
      }

      // Also enqueue sky entries along edge columns where neighbor column had opaque at same height
      for (let i = 0; i < sTail; i++) {
        const idx = q[i];
        const sky = light[idx] >>> 4;
        if (sky <= 1) continue;
        const y = idx >>> 8;
        const lx = idx & 15;
        const lz = (idx >>> 4) & 15;

        for (let d = 0; d < 6; d++) {
          let nx = lx, ny = y, nz = lz;
          if (d === 0) nx++;
          else if (d === 1) nx--;
          else if (d === 2) nz++;
          else if (d === 3) nz--;
          else if (d === 4) ny++;
          else ny--;
          if (nx < 0 || nx > 15 || nz < 0 || nz > 15 || ny < 0 || ny > topLimit) continue;
          const nIdx = (ny << 8) | (nz << 4) | nx;
          const nid = data[nIdx];
          let drop = 1;
          if (nid !== 0) {
            const nb = BLOCKS[nid];
            if (nb && nb.solid && !nb.transparent) continue;
            if (nb && (nid === 7 || nid === 47 || nid === 88 || nb.liquid || nid === 9 || nid === 31)) drop = 2;
          }
          const nextSky = sky - drop;
          if (nextSky > (light[nIdx] >>> 4)) {
            light[nIdx] = (light[nIdx] & 0x0f) | (nextSky << 4);
            if (nextSky > 1 && sTail < 32768) q[sTail++] = nIdx;
          }
        }
      }

      // Pass 2: Seed cross-chunk block lights on chunk boundaries if neighbor is loaded
      const nL = this.getChunk(chunk.cx - 1, chunk.cz)?.light || null;
      const nR = this.getChunk(chunk.cx + 1, chunk.cz)?.light || null;
      const nB = this.getChunk(chunk.cx, chunk.cz - 1)?.light || null;
      const nF = this.getChunk(chunk.cx, chunk.cz + 1)?.light || null;
      const trySeedEdge = (lx, y, lz, nbVal) => {
        const bl = (nbVal & 0xf) - 1;
        if (bl <= 0) return;
        const idx = (y << 8) | (lz << 4) | lx;
        const id = data[idx];
        const b = id ? BLOCKS[id] : null;
        if (b && b.solid && !b.transparent) return;
        if (bl > (light[idx] & 0xf)) {
          light[idx] = (light[idx] & 0xf0) | bl;
          if (bTail < 32768) q[32767 - bTail++] = idx;
        }
      };
      if (nL || nR || nB || nF) {
        for (let y = 0; y <= topLimit; y++) {
          const yOff = y << 8;
          for (let k = 0; k < 16; k++) {
            if (nL) trySeedEdge(0, y, k, nL[yOff | (k << 4) | 15]);
            if (nR) trySeedEdge(15, y, k, nR[yOff | (k << 4)]);
            if (nB) trySeedEdge(k, y, 0, nB[yOff | (15 << 4) | k]);
            if (nF) trySeedEdge(k, y, 15, nF[yOff | k]);
          }
        }
      }

      // Pass 3: Block light BFS (stored from back of shared LIGHT_QUEUE)
      let bHead = 0;
      while (bHead < bTail) {
        const idx = q[32767 - bHead++];
        const bl = light[idx] & 0xf;
        if (bl <= 1) continue;
        const y = idx >>> 8;
        const lx = idx & 15;
        const lz = (idx >>> 4) & 15;

        for (let d = 0; d < 6; d++) {
          let nx = lx, ny = y, nz = lz;
          if (d === 0) nx++;
          else if (d === 1) nx--;
          else if (d === 2) nz++;
          else if (d === 3) nz--;
          else if (d === 4) ny++;
          else ny--;
          if (nx < 0 || nx > 15 || nz < 0 || nz > 15 || ny < 0 || ny >= CHUNK_H) continue;
          const nIdx = (ny << 8) | (nz << 4) | nx;
          const nid = data[nIdx];
          let drop = 1;
          if (nid !== 0) {
            const nb = BLOCKS[nid];
            if (nb && nb.solid && !nb.transparent) continue;
            if (nb && (nid === 7 || nid === 47 || nid === 88 || nb.liquid || nid === 9 || nid === 31)) drop = 2;
          }
          const nextBl = bl - drop;
          if (nextBl > (light[nIdx] & 0xf)) {
            light[nIdx] = (light[nIdx] & 0xf0) | nextBl;
            if (nextBl > 1 && bTail < 32768) q[32767 - bTail++] = nIdx;
          }
        }
      }
    }

    getLight(wx, wy, wz) {
      if (wy < 0) return { sky: 0, block: 0 };
      if (wy >= CHUNK_H) return { sky: 15, block: 0 };
      const cx = Math.floor(wx / CHUNK_W);
      const cz = Math.floor(wz / CHUNK_W);
      const chunk = this.getChunk(cx, cz);
      if (!chunk || !chunk.light) return { sky: 15, block: 0 };
      const lx = ((wx % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const lz = ((wz % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const v = chunk.light[(wy << 8) | (lz << 4) | lx];
      return { sky: v >>> 4, block: v & 0xf };
    }

    generateChunk(cx, cz) {
      const data = new Uint8Array(CHUNK_W * CHUNK_H * CHUNK_W);
      const meta = new Uint8Array((CHUNK_W * CHUNK_H * CHUNK_W) >> 1);
      const baseX = cx * CHUNK_W;
      const baseZ = cz * CHUNK_W;
      const surface = new Int16Array(16 * 16);
      const biomes = new Array(16 * 16);
      let maxY = 1;

      const setLocal = (lx, y, lz, id) => {
        if (y < 0 || y >= CHUNK_H) return;
        data[(y << 8) | (lz << 4) | lx] = id;
        if (id !== 0 && y > maxY) maxY = y;
      };
      const setLocalMeta = (lx, y, lz, mv) => {
        if (y < 0 || y >= CHUNK_H) return;
        const idx = (y << 8) | (lz << 4) | lx;
        const bi = idx >> 1;
        meta[bi] = (idx & 1) ? ((meta[bi] & 0x0f) | ((mv & 0xf) << 4)) : ((meta[bi] & 0xf0) | (mv & 0xf));
      };
      const applyChunkEditsAndMeta = (ck) => {
        const edits = this.chunkEdits.get(ck);
        if (edits) {
          for (const [idx, blockId] of edits.entries()) {
            data[idx] = blockId;
            const ey = idx >>> 8;
            if (blockId !== 0 && ey > maxY) maxY = ey;
          }
        }
        const mEdits = this.chunkMetaEdits.get(ck);
        if (mEdits) {
          for (const [idx, mv] of mEdits.entries()) {
            const bi = idx >> 1;
            meta[bi] = (idx & 1) ? ((meta[bi] & 0x0f) | ((mv & 0xf) << 4)) : ((meta[bi] & 0xf0) | (mv & 0xf));
          }
        }
      };
      const getLocal = (lx, y, lz) => {
        if (y < 0 || y >= CHUNK_H) return 0;
        return data[(y << 8) | (lz << 4) | lx];
      };

      if (this.dimension === 'end') {
        for (let lx = 0; lx < 16; lx++) {
          const wx = baseX + lx;
          for (let lz = 0; lz < 16; lz++) {
            const wz = baseZ + lz;
            const dist = Math.hypot(wx, wz);
            if (dist <= 36) {
              const botY = Math.round(38 + dist * 0.24);
              const topY = Math.round(50 + valueNoise2d(wx * 0.06, wz * 0.06, this.seed + 71) * 2.5);
              for (let y = botY; y <= topY; y++) setLocal(lx, y, lz, 93); // End Stone
            }
          }
        }
        // Central Return Portal bedrock cradle at (0,52,0)
        if (cx >= -1 && cx <= 0 && cz >= -1 && cz <= 0) {
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              const rx = dx - baseX, rz = dz - baseZ;
              if (rx >= 0 && rx < 16 && rz >= 0 && rz < 16) {
                setLocal(rx, 51, rz, 12);
                if (dx === 0 && dz === 0) {
                  setLocal(rx, 52, rz, 12); setLocal(rx, 53, rz, 12); setLocal(rx, 54, rz, 12);
                }
              }
            }
          }
        }
        // 6 Obsidian Pillars + End Crystals around central island
        for (let p = 0; p < 6; p++) {
          const ang = (p / 6) * Math.PI * 2;
          const px = Math.round(Math.cos(ang) * 22);
          const pz = Math.round(Math.sin(ang) * 22);
          const pyTop = 64 + (p % 3) * 4;
          for (let ox = -1; ox <= 1; ox++) {
            for (let oz = -1; oz <= 1; oz++) {
              const lx = px + ox - baseX, lz = pz + oz - baseZ;
              if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) {
                for (let y = 46; y <= pyTop; y++) setLocal(lx, y, lz, 23);
              }
            }
          }
          const clx = px - baseX, clz = pz - baseZ;
          if (clx >= 0 && clx < 16 && clz >= 0 && clz < 16) {
            setLocal(clx, pyTop + 1, clz, 96); // End Crystal
          }
        }
        // Deterministic End City platform & tower at chunk (3,3) -> x=48..63, z=48..63
        if (cx === 3 && cz === 3) {
          for (let dx = 2; dx <= 13; dx++) {
            for (let dz = 2; dz <= 13; dz++) {
              setLocal(dx, 50, dz, 93);
              setLocal(dx, 51, dz, 204); // Purpur Courtyard
            }
          }
          for (let dy = 52; dy <= 62; dy++) {
            for (let dx = 4; dx <= 11; dx++) {
              for (let dz = 4; dz <= 11; dz++) {
                const edge = dx === 4 || dx === 11 || dz === 4 || dz === 11;
                const floor = dy === 52 || dy === 57 || dy === 62;
                if (edge || floor) setLocal(dx, dy, dz, 204);
                else setLocal(dx, dy, dz, 0);
              }
            }
          }
          for (let dy = 52; dy <= 61; dy++) setLocal(6, dy, 6, 66); // Ladder inside End City
          setLocal(7, 54, 4, 0); setLocal(8, 54, 4, 0);
          setLocal(4, 59, 7, 205); setLocal(11, 59, 8, 205); // End Rods
          setLocal(7, 63, 7, 205); setLocal(8, 63, 8, 205);
          setLocal(7, 63, 8, 38); // Top End City Elytra Treasure Chest (x=55, y=63, z=56)
        }
        const ck = VoxelWorld.chunkKey(cx, cz);
        applyChunkEditsAndMeta(ck);
        const chunk = { cx, cz, data, meta, maxY, light: null };
        this.chunks.set(ck, chunk);
        this.computeChunkLight(chunk);
        this.markDirtyWithNeighbors(cx, cz);
        return chunk;
      }

      if (this.dimension === 'nether') {
        const netherLava = 24;
        for (let lx = 0; lx < 16; lx++) {
          const wx = baseX + lx;
          for (let lz = 0; lz < 16; lz++) {
            const wz = baseZ + lz;
            const floorY = this.getSurfaceHeight(wx, wz, 'nether');
            const ceilY = Math.max(floorY + 14, Math.min(88, 76 + Math.round(valueNoise2d(wx * 0.04, wz * 0.04, this.seed + 888) * 10)));
            setLocal(lx, 0, lz, 12);
            const soulPatch = valueNoise2d(wx * 0.05, wz * 0.05, this.seed + 919) > 0.32;
            for (let y = 1; y <= floorY; y++) {
              const oh = hash3(wx, y, wz, this.seed + 1999);
              let id = 62; // Netherrack
              if (y === floorY && floorY <= netherLava + 2 && soulPatch) id = 64; // Soul Sand
              else if (y >= 8 && y <= 22 && (oh & 255) === 0) id = 200; // Rare Ancient Debris
              else if (y > 4 && (oh & 63) === 0) id = 65; // Quartz Ore
              setLocal(lx, y, lz, id);
            }
            for (let y = floorY + 1; y <= netherLava; y++) {
              setLocal(lx, y, lz, 49); // Lava ocean
            }
            for (let y = ceilY; y < 92; y++) {
              setLocal(lx, y, lz, 62);
            }
            setLocal(lx, 92, lz, 12); // Ceiling Bedrock
            if ((hash2(wx, wz, this.seed + 3131) & 31) === 0) {
              setLocal(lx, ceilY - 1, lz, 24); // Hanging Glowstone
            }
          }
        }
        // Deterministic Nether Fortress bridges & Nether Wart / Chest rooms
        const isFortX = (((cx % 6) + 6) % 6) === 2;
        const isFortZ = (((cz % 6) + 6) % 6) === 2;
        if (isFortX || isFortZ) {
          for (let lx = 0; lx < 16; lx++) {
            for (let lz = 0; lz < 16; lz++) {
              const onBridge = (isFortX && lz >= 5 && lz <= 10) || (isFortZ && lx >= 5 && lx <= 10);
              if (!onBridge) continue;
              setLocal(lx, 38, lz, 91); // Nether Brick deck
              for (let dy = 1; dy <= 3; dy++) setLocal(lx, 38 + dy, lz, 0);
              const edge = (isFortX && (lz === 5 || lz === 10)) || (isFortZ && (lx === 5 || lx === 10));
              if (edge && ((lx + lz) & 1) === 0) setLocal(lx, 39, lz, 92); // Nether Brick Fence
              if (((lx === 3 && lz === 7) || (lx === 12 && lz === 8)) && (getLocal(lx, 36, lz) === 0)) {
                for (let y = 24; y < 38; y++) setLocal(lx, y, lz, 91); // Support pillar
              }
            }
          }
          if (isFortX && isFortZ) {
            setLocal(7, 38, 7, 64); setLocal(7, 39, 7, 90); // Nether Wart
            setLocal(8, 38, 7, 64); setLocal(8, 39, 7, 90);
            setLocal(7, 39, 9, 38); // Fortress Chest
          }
        }
        const ck = VoxelWorld.chunkKey(cx, cz);
        applyChunkEditsAndMeta(ck);
        const chunk = { cx, cz, data, meta, maxY, light: null };
        this.chunks.set(ck, chunk);
        this.computeChunkLight(chunk);
        this.markDirtyWithNeighbors(cx, cz);
        return chunk;
      }

      if (this.worldType === 'superflat') {
        for (let lx = 0; lx < 16; lx++) {
          for (let lz = 0; lz < 16; lz++) {
            setLocal(lx, 0, lz, 12);
            setLocal(lx, 1, lz, 2);
            setLocal(lx, 2, lz, 2);
            setLocal(lx, 3, lz, 2);
            setLocal(lx, 4, lz, 1);
          }
        }
        const ck = VoxelWorld.chunkKey(cx, cz);
        applyChunkEditsAndMeta(ck);
        const chunk = { cx, cz, data, meta, maxY, light: null };
        this.chunks.set(ck, chunk);
        this.computeChunkLight(chunk);
        this.markDirtyWithNeighbors(cx, cz);
        return chunk;
      }

      const caveSeed = (this.seed + 777) | 0;
      const oreSeed = (this.seed + 1909) | 0;
      for (let lx = 0; lx < 16; lx++) {
        const wx = baseX + lx;
        for (let lz = 0; lz < 16; lz++) {
          const wz = baseZ + lz;
          const colIdx = (lz << 4) | lx;
          const bio = this.getBiome(wx, wz);
          biomes[colIdx] = bio;
          const topY = this.getSurfaceHeight(wx, wz, bio);
          surface[colIdx] = topY;
          const isRavine = topY > SEA_LEVEL + 2 && Math.abs(valueNoise2d(wx * 0.015, wz * 0.015, this.seed + 4242)) < 0.022;

          data[colIdx] = 12; // Bedrock y=0
          const effTop = isRavine ? Math.max(12, topY - 16) : topY;
          if (effTop > maxY) maxY = effTop;
          const caveLimit = topY - 4 < 22 ? topY - 4 : 22;
          const subStart = topY - 3;

          const topBlock = (topY <= SEA_LEVEL + 1 && bio !== 'swamp')
            ? (bio === 'badlands' ? 221 : 10)
            : (bio === 'desert' ? 10 : (bio === 'badlands' ? 221 : ((bio === 'taiga' || topY >= 56) ? 13 : ((topY <= SEA_LEVEL && bio === 'swamp') ? 21 : 1))));
          const subBlock = (topY <= SEA_LEVEL + 1 && bio !== 'swamp')
            ? (bio === 'badlands' ? 221 : 10)
            : (bio === 'desert' ? 22 : (bio === 'badlands' ? 220 : ((bio === 'mountains' && topY >= 52) ? 3 : 2)));

          let caveCarved = false;
          for (let y = 1; y <= effTop; y++) {
            if (y > 2 && y < caveLimit) {
              if ((y & 1) === 1) caveCarved = caveNoise(wx * 0.09, y * 0.12, wz * 0.09, caveSeed) > 0.70;
              if (caveCarved) {
                if (y <= 5) data[(y << 8) | colIdx] = 49; // Deep cave Lava pockets
                continue;
              }
            }
            let b = y <= 14 ? 98 : 3;
            if (y === topY) {
              b = topBlock;
            } else if (y >= subStart) {
              b = (bio === 'desert' && y === topY - 1 && topY > SEA_LEVEL + 1) ? 10 : subBlock;
            } else if (y <= 34) {
              const oreH = hash3(wx, y, wz, oreSeed);
              if (y >= 2 && y <= 14 && (oreH & 127) === 0) b = 34;      // Diamond Ore
              else if (y >= 4 && y <= 26 && (oreH & 63) === 1) b = 33;  // Iron Ore
              else if (y >= 4 && y <= 28 && (oreH & 127) === 5) b = 99; // Gold Ore
              else if (y >= 6 && (oreH & 31) === 2) b = 32;             // Coal Ore
            }
            data[(y << 8) | colIdx] = b;
          }

          if (SEA_LEVEL > topY) {
            if (SEA_LEVEL > maxY) maxY = SEA_LEVEL;
            const iceTop = bio === 'taiga';
            for (let y = topY + 1; y <= SEA_LEVEL; y++) {
              data[(y << 8) | colIdx] = (y === SEA_LEVEL && iceTop) ? 31 : 11;
            }
          }

          if (bio === 'swamp' && topY === SEA_LEVEL && (hash2(wx, wz, this.seed + 612) & 15) === 0) {
            setLocal(lx, topY + 1, lz, 79);
            setLocal(lx, topY + 2, lz, 79);
          } else if (topY > SEA_LEVEL + 1 && topY < 54 && bio !== 'desert') {
            const r = hash2(wx, wz, this.seed + 909) & 63;
            if (r < (bio === 'forest' || bio === 'jungle' ? 8 : 5)) setLocal(lx, topY + 1, lz, 15);
            else if (r === 8) setLocal(lx, topY + 1, lz, 14);
          } else if (bio === 'desert' && topY > SEA_LEVEL + 1) {
            const r = hash2(wx, wz, this.seed + 421) & 127;
            if (r === 0 && lx > 0 && lx < 15 && lz > 0 && lz < 15) {
              const ch = 2 + (hash2(wx, wz, this.seed + 422) & 1);
              for (let dy = 1; dy <= ch; dy++) setLocal(lx, topY + dy, lz, 45); // Cactus
            }
          }
        }
      }

      // Deterministic biome trees safely inside chunk interior
      for (let lx = 2; lx <= 13; lx += 3) {
        for (let lz = 2; lz <= 13; lz += 3) {
          const wx = baseX + lx;
          const wz = baseZ + lz;
          const bio = biomes[(lz << 4) | lx];
          const topY = surface[(lz << 4) | lx];
          if (bio === 'desert' || bio === 'badlands' || topY <= SEA_LEVEL + 2 || topY >= 56) continue;
          const h = hash2(wx, wz, this.seed + 515);
          const mask = (bio === 'jungle' || bio === 'forest' || bio === 'cherry_grove') ? 7 : (bio === 'taiga' ? 11 : (bio === 'savanna' ? 23 : 15));
          if ((h & mask) === 0) {
            const isJungle = bio === 'jungle';
            const isSpruce = bio === 'taiga';
            const isCherry = bio === 'cherry_grove';
            const isBirch = !isJungle && !isSpruce && !isCherry && bio !== 'savanna' && ((h >>> 6) & 3) === 0;
            const logId = isCherry ? 218 : (isJungle ? 87 : (isSpruce ? 46 : (isBirch ? 19 : 6)));
            const leafId = isCherry ? 219 : (isJungle ? 88 : (isSpruce ? 47 : 7));
            const trunkH = isJungle ? 6 + ((h >>> 4) & 3) : (isSpruce ? 5 + ((h >>> 4) & 1) : 4 + ((h >>> 4) & 1));
            for (let dy = 1; dy <= trunkH; dy++) setLocal(lx, topY + dy, lz, logId);
            const leafStart = topY + trunkH - (isSpruce ? 2 : 1);
            const leafTop = topY + trunkH + 2;
            for (let y = leafStart; y <= leafTop; y++) {
              const rad = isSpruce
                ? Math.max(0, Math.min(2, Math.floor((leafTop - y) * 0.75)))
                : (y >= topY + trunkH + 1 ? 1 : 2);
              for (let dx = -rad; dx <= rad; dx++) {
                for (let dz = -rad; dz <= rad; dz++) {
                  if (dx === 0 && dz === 0 && y <= topY + trunkH) continue;
                  if (Math.abs(dx) === 2 && Math.abs(dz) === 2 && y === leafStart) continue;
                  const tx = lx + dx;
                  const tz = lz + dz;
                  if (tx >= 0 && tx < 16 && tz >= 0 && tz < 16 && getLocal(tx, y, tz) === 0) {
                    setLocal(tx, y, tz, leafId);
                  }
                }
              }
            }
          }
        }
      }

      // Lightweight deterministic Village cottage & Underground Dungeon
      if (cx !== 0 || cz !== 0) {
        const vh = hash2(cx, cz, this.seed + 4499);
        if ((vh & 31) === 0) {
          const midBio = biomes[(8 << 4) | 8];
          const midY = surface[(8 << 4) | 8];
          if ((midBio === 'plains' || midBio === 'desert') && midY > SEA_LEVEL + 1 && midY < 56) {
            const wall = midBio === 'desert' ? 22 : 5;
            const trim = midBio === 'desert' ? 22 : 6;
            const roof = midBio === 'desert' ? 22 : 18;
            for (let dx = 4; dx <= 10; dx++) {
              for (let dz = 4; dz <= 10; dz++) {
                setLocal(dx, midY, dz, 4);
                for (let dy = 1; dy <= 5; dy++) setLocal(dx, midY + dy, dz, 0);
              }
            }
            for (let dx = 4; dx <= 10; dx++) {
              for (let dz = 4; dz <= 10; dz++) {
                const edge = dx === 4 || dx === 10 || dz === 4 || dz === 10;
                const corner = (dx === 4 || dx === 10) && (dz === 4 || dz === 10);
                for (let dy = 1; dy <= 3; dy++) {
                  if (edge) {
                    const isWin = !corner && dy === 2 && (dx === 7 || dz === 7);
                    setLocal(dx, midY + dy, dz, isWin ? 9 : (corner ? trim : wall));
                  }
                }
                setLocal(dx, midY + 4, dz, roof);
              }
            }
            setLocal(7, midY + 1, 4, 42);
            setLocal(7, midY + 2, 4, 0);
            setLocal(7, midY + 3, 5, 36);
            setLocal(5, midY + 1, 9, 38);
            setLocal(9, midY + 1, 9, 35);
            setLocal(6, midY + 1, 9, 39);
          }
        }
        const dh = hash2(cx, cz, this.seed + 8811);
        if ((dh & 31) === 0) {
          const floorY = 10;
          for (let dx = 5; dx <= 10; dx++) {
            for (let dz = 5; dz <= 10; dz++) {
              setLocal(dx, floorY, dz, ((dx + dz) & 1) ? 73 : 4);
              for (let dy = 1; dy <= 3; dy++) {
                const wall = dx === 5 || dx === 10 || dz === 5 || dz === 10;
                setLocal(dx, floorY + dy, dz, wall ? (((dx + dy + dz) % 3 === 0) ? 73 : 4) : 0);
              }
              setLocal(dx, floorY + 4, dz, 4);
            }
          }
          setLocal(7, floorY + 1, 7, 38);
          setLocal(6, floorY + 2, 6, 36);
        }
        // Lightweight Desert Temple or Shipwreck on deterministic rare hash
        const sth = hash2(cx, cz, this.seed + 7177);
        if ((sth & 63) === 0) {
          const midBio = biomes[(8 << 4) | 8];
          const midY = surface[(8 << 4) | 8];
          if (midBio === 'desert' && midY > SEA_LEVEL + 1 && midY < 56) {
            for (let layer = 0; layer < 4; layer++) {
              const r = 4 - layer;
              for (let dx = 8 - r; dx <= 8 + r; dx++) {
                for (let dz = 8 - r; dz <= 8 + r; dz++) {
                  const rim = dx === 8 - r || dx === 8 + r || dz === 8 - r || dz === 8 + r;
                  setLocal(dx, midY + layer + 1, dz, rim ? 22 : (layer === 0 ? 220 : 0));
                }
              }
            }
            setLocal(8, midY, 8, 67); // Hidden TNT trap below pressure plate
            setLocal(8, midY + 1, 8, 59);
            setLocal(6, midY + 1, 8, 38); // Desert Temple Loot Chest
            setLocal(8, midY + 1, 10, 38);
          } else if (midY <= SEA_LEVEL - 2) {
            const wy = Math.max(SEA_LEVEL - 3, midY + 1);
            for (let dx = 4; dx <= 11; dx++) {
              for (let dz = 6; dz <= 9; dz++) {
                const edge = dx === 4 || dx === 11 || dz === 6 || dz === 9;
                setLocal(dx, wy, dz, 5);
                setLocal(dx, wy + 1, dz, edge ? 18 : 0);
              }
            }
            for (let dy = 1; dy <= 5; dy++) setLocal(8, wy + dy, 7, 6); // Mast
            setLocal(9, wy + 1, 7, 38); // Shipwreck Treasure Chest
          }
        }
        // Deterministic Stronghold End Portal Room at chunk (6,6)
        if (cx === 6 && cz === 6) {
          const sy = 16;
          for (let dx = 4; dx <= 12; dx++) {
            for (let dz = 4; dz <= 12; dz++) {
              setLocal(dx, sy, dz, 16); // Stone Bricks floor
              for (let dy = 1; dy <= 4; dy++) {
                const wall = dx === 4 || dx === 12 || dz === 4 || dz === 12;
                setLocal(dx, sy + dy, dz, wall ? 16 : 0);
              }
              setLocal(dx, sy + 5, dz, 16);
            }
          }
          for (let dx = 6; dx <= 10; dx++) {
            for (let dz = 6; dz <= 10; dz++) {
              const rim = dx === 6 || dx === 10 || dz === 6 || dz === 10;
              const corner = (dx === 6 || dx === 10) && (dz === 6 || dz === 10);
              if (rim && !corner) {
                setLocal(dx, sy + 1, dz, 94); // End Portal Frame
                if ((dx === 7 && dz === 6) || (dx === 10 && dz === 8)) setLocalMeta(dx, sy + 1, dz, 4); // Pre-filled Eye
              }
            }
          }
          setLocal(5, sy + 2, 5, 36);
          setLocal(11, sy + 2, 11, 36);
          setLocal(5, sy + 1, 11, 38);
        }
      }

      const ck = VoxelWorld.chunkKey(cx, cz);
      applyChunkEditsAndMeta(ck);
      const chunk = { cx, cz, data, meta, maxY, light: null };
      this.chunks.set(ck, chunk);
      this.computeChunkLight(chunk);
      this.markDirtyWithNeighbors(cx, cz);
      return chunk;
    }

    getChunk(cx, cz) {
      return this.chunks.get(VoxelWorld.chunkKey(cx, cz)) || null;
    }

    getBlock(wx, wy, wz) {
      if (wy < 0 || wy >= CHUNK_H) return 0;
      const cx = Math.floor(wx / CHUNK_W);
      const cz = Math.floor(wz / CHUNK_W);
      const chunk = this.getChunk(cx, cz);
      if (!chunk) return 0;
      const lx = ((wx % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const lz = ((wz % CHUNK_W) + CHUNK_W) % CHUNK_W;
      return chunk.data[(wy << 8) | (lz << 4) | lx];
    }

    getMeta(wx, wy, wz) {
      if (wy < 0 || wy >= CHUNK_H) return 0;
      const cx = Math.floor(wx / CHUNK_W);
      const cz = Math.floor(wz / CHUNK_W);
      const chunk = this.getChunk(cx, cz);
      if (!chunk || !chunk.meta) return 0;
      const lx = ((wx % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const lz = ((wz % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const idx = (wy << 8) | (lz << 4) | lx;
      const b = chunk.meta[idx >> 1];
      return (idx & 1) ? (b >>> 4) : (b & 0xf);
    }

    setMeta(wx, wy, wz, val, record = true) {
      if (wy < 0 || wy >= CHUNK_H) return;
      const mv = val & 0xf;
      if (record) this.recordMetaEdit(wx, wy, wz, mv);
      if (this._worker && record) {
        this._worker.postMessage({ type: 'meta', wx, wy, wz, val: mv, dim: this.dimension });
      }
      const cx = Math.floor(wx / CHUNK_W);
      const cz = Math.floor(wz / CHUNK_W);
      const chunk = this.getChunk(cx, cz);
      if (!chunk) return;
      if (!chunk.meta) chunk.meta = new Uint8Array((CHUNK_W * CHUNK_H * CHUNK_W) >> 1);
      const lx = ((wx % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const lz = ((wz % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const idx = (wy << 8) | (lz << 4) | lx;
      const bi = idx >> 1;
      chunk.meta[bi] = (idx & 1) ? ((chunk.meta[bi] & 0x0f) | (mv << 4)) : ((chunk.meta[bi] & 0xf0) | mv);
      this.pendingDirty.add(VoxelWorld.chunkKey(cx, cz));
      if (lx === 0) this.markIfLoaded(cx - 1, cz);
      if (lx === 15) this.markIfLoaded(cx + 1, cz);
      if (lz === 0) this.markIfLoaded(cx, cz - 1);
      if (lz === 15) this.markIfLoaded(cx, cz + 1);
    }

    setBlock(wx, wy, wz, blockId, record = true) {
      if (wy < 0 || wy >= CHUNK_H) return;
      const cx = Math.floor(wx / CHUNK_W);
      const cz = Math.floor(wz / CHUNK_W);
      if (record) this.recordEdit(wx, wy, wz, blockId);
      if (this._worker && record) {
        this._worker.postMessage({ type: 'edit', wx, wy, wz, blockId, dim: this.dimension });
      }
      const chunk = this.getChunk(cx, cz);
      if (!chunk) return;
      const lx = ((wx % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const lz = ((wz % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const idx = (wy << 8) | (lz << 4) | lx;
      chunk.data[idx] = blockId;
      if (blockId === 0 && chunk.meta) {
        const bi = idx >> 1;
        chunk.meta[bi] = (idx & 1) ? (chunk.meta[bi] & 0x0f) : (chunk.meta[bi] & 0xf0);
        if (record) this.recordMetaEdit(wx, wy, wz, 0);
      }
      if (blockId !== 0 && wy > (chunk.maxY || 0)) chunk.maxY = wy;
      if (!this.remoteOnly) {
        this.computeChunkLight(chunk);
        if (lx <= 2 && this.getChunk(cx - 1, cz)) this.computeChunkLight(this.getChunk(cx - 1, cz));
        if (lx >= 13 && this.getChunk(cx + 1, cz)) this.computeChunkLight(this.getChunk(cx + 1, cz));
        if (lz <= 2 && this.getChunk(cx, cz - 1)) this.computeChunkLight(this.getChunk(cx, cz - 1));
        if (lz >= 13 && this.getChunk(cx, cz + 1)) this.computeChunkLight(this.getChunk(cx, cz + 1));
      }
      this.pendingDirty.add(VoxelWorld.chunkKey(cx, cz));
      if (lx === 0) this.markIfLoaded(cx - 1, cz);
      if (lx === 15) this.markIfLoaded(cx + 1, cz);
      if (lz === 0) this.markIfLoaded(cx, cz - 1);
      if (lz === 15) this.markIfLoaded(cx, cz + 1);
    }

    settleGravityFrom(wx, wy, wz, pendingEdits = null) {
      let moved = 0;
      for (let y = Math.max(1, wy); y < CHUNK_H - 1; y++) {
        const id = this.getBlock(wx, y, wz);
        if (id !== 10 && id !== 20 && id !== 221) {
          if (moved === 0 && y > wy + 1) break;
          continue;
        }
        let targetY = y;
        while (targetY > 1) {
          const belowId = this.getBlock(wx, targetY - 1, wz);
          const bb = BLOCKS[belowId];
          if (belowId === 0 || (bb && bb.liquid) || bb?.cross || bb?.shape === 'carpet') {
            targetY--;
          } else {
            break;
          }
        }
        if (targetY < y) {
          this.setBlock(wx, y, wz, 0, true);
          this.setBlock(wx, targetY, wz, id, true);
          if (pendingEdits) {
            pendingEdits[`${wx},${y},${wz}`] = 0;
            pendingEdits[`${wx},${targetY},${wz}`] = id;
          }
          moved++;
        }
      }
      return moved;
    }

    flowWaterFrom(wx, wy, wz, maxSpread = 16, pendingEdits = null) {
      const queue = [];
      const seen = new Set();
      const pushSeed = (x, y, z, depth) => {
        if (y < 1 || y >= CHUNK_H) return;
        const k = `${x},${y},${z}`;
        if (seen.has(k)) return;
        seen.add(k);
        queue.push([x, y, z, depth]);
      };

      const curId = this.getBlock(wx, wy, wz);
      if (curId === 11) {
        pushSeed(wx, wy, wz, 0);
      } else {
        const dirs = [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0]];
        for (const [dx, dy, dz] of dirs) {
          if (this.getBlock(wx + dx, wy + dy, wz + dz) === 11) {
            pushSeed(wx + dx, wy + dy, wz + dz, 0);
          }
        }
      }

      let spreadCount = 0;
      while (queue.length > 0 && spreadCount < maxSpread) {
        const [x, y, z, depth] = queue.shift();
        const below = this.getBlock(x, y - 1, z);
        if (y > 1 && below === 49) {
          this.setBlock(x, y - 1, z, 23, true);
          if (pendingEdits) pendingEdits[`${x},${y - 1},${z}`] = 23;
          spreadCount++;
          continue;
        }
        if (y > 1 && below === 0) {
          this.setBlock(x, y - 1, z, 11, true);
          if (pendingEdits) pendingEdits[`${x},${y - 1},${z}`] = 11;
          spreadCount++;
          pushSeed(x, y - 1, z, depth);
          continue;
        }
        if (depth >= 4) continue;
        const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
        for (const [dx, dz] of dirs) {
          const nx = x + dx;
          const nz = z + dz;
          const nb = this.getBlock(nx, y, nz);
          if (nb === 49 && spreadCount < maxSpread) {
            this.setBlock(nx, y, nz, 4, true);
            if (pendingEdits) pendingEdits[`${nx},${y},${nz}`] = 4;
            spreadCount++;
          } else if (nb === 0 && spreadCount < maxSpread) {
            this.setBlock(nx, y, nz, 11, true);
            if (pendingEdits) pendingEdits[`${nx},${y},${nz}`] = 11;
            spreadCount++;
            pushSeed(nx, y, nz, depth + 1);
          }
        }
      }
      return spreadCount;
    }

    flowLavaFrom(wx, wy, wz, maxSpread = 6, pendingEdits = null) {
      const queue = [];
      const seen = new Set();
      const pushSeed = (x, y, z, depth) => {
        if (y < 1 || y >= CHUNK_H) return;
        const k = `${x},${y},${z}`;
        if (seen.has(k)) return;
        seen.add(k);
        queue.push([x, y, z, depth]);
      };
      if (this.getBlock(wx, wy, wz) === 49) pushSeed(wx, wy, wz, 0);
      else {
        const dirs = [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0]];
        for (const [dx, dy, dz] of dirs) {
          if (this.getBlock(wx + dx, wy + dy, wz + dz) === 49) pushSeed(wx + dx, wy + dy, wz + dz, 0);
        }
      }
      let spreadCount = 0;
      while (queue.length > 0 && spreadCount < maxSpread) {
        const [x, y, z, depth] = queue.shift();
        const below = this.getBlock(x, y - 1, z);
        if (y > 1 && below === 11) {
          this.setBlock(x, y - 1, z, 23, true);
          if (pendingEdits) pendingEdits[`${x},${y - 1},${z}`] = 23;
          spreadCount++;
          continue;
        }
        if (y > 1 && below === 0) {
          this.setBlock(x, y - 1, z, 49, true);
          if (pendingEdits) pendingEdits[`${x},${y - 1},${z}`] = 49;
          spreadCount++;
          pushSeed(x, y - 1, z, depth);
          continue;
        }
        if (depth >= 2) continue;
        const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
        for (const [dx, dz] of dirs) {
          const nx = x + dx, nz = z + dz;
          const nb = this.getBlock(nx, y, nz);
          if (nb === 11 && spreadCount < maxSpread) {
            this.setBlock(nx, y, nz, 4, true);
            if (pendingEdits) pendingEdits[`${nx},${y},${nz}`] = 4;
            spreadCount++;
          } else if (nb === 0 && spreadCount < maxSpread) {
            this.setBlock(nx, y, nz, 49, true);
            if (pendingEdits) pendingEdits[`${nx},${y},${nz}`] = 49;
            spreadCount++;
            pushSeed(nx, y, nz, depth + 1);
          }
        }
      }
      return spreadCount;
    }

    tickFireAt(wx, wy, wz, pendingEdits = null) {
      if (this.getBlock(wx, wy, wz) !== 217) return 0;
      let changes = 0;
      const flammable = new Set([5, 6, 7, 15, 17, 18, 19, 30, 35, 39, 40, 42, 46, 47, 74, 76, 87, 88, 218, 219]);
      const dirs = [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]];
      for (const [dx, dy, dz] of dirs) {
        const nx = wx + dx, ny = wy + dy, nz = wz + dz;
        const bid = this.getBlock(nx, ny, nz);
        if (flammable.has(bid)) {
          this.setBlock(nx, ny, nz, Math.random() < 0.55 ? 217 : 0, true);
          if (pendingEdits) pendingEdits[`${nx},${ny},${nz}`] = this.getBlock(nx, ny, nz);
          changes++;
          break;
        }
      }
      const under = this.getBlock(wx, wy - 1, wz);
      if (under !== 62 && Math.random() < 0.35) {
        this.setBlock(wx, wy, wz, 0, true);
        if (pendingEdits) pendingEdits[`${wx},${wy},${wz}`] = 0;
        changes++;
      }
      return changes;
    }

    updateRedstoneFrom(wx, wy, wz, pendingEdits = null, radius = 14, ignitedTntOut = null, dispOut = null) {
      const dustPos = [];
      const lampPos = [];
      const pistonPos = [];
      const torchPos = [];
      const repeaterPos = [];
      const dispPos = [];
      const activeSeeds = [];
      const visited = new Set();
      const q = [];
      const scanQueue = [[wx, wy, wz, 0]];
      const scanned = new Set([`${wx},${wy},${wz}`]);
      const dirs6 = [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]];

      while (scanQueue.length > 0) {
        const [x, y, z, d] = scanQueue.shift();
        const id = this.getBlock(x, y, z);
        if (id === 55 || id === 56) dustPos.push([x, y, z]);
        else if (id === 60 || id === 61) lampPos.push([x, y, z]);
        else if (id === 85) pistonPos.push([x, y, z]);
        else if (id === 84) torchPos.push([x, y, z]);
        else if (id === 213) repeaterPos.push([x, y, z]);
        else if (id === 215) dispPos.push([x, y, z]);
        else if (
          id === 58 ||
          (id === 59 && this._activePlates?.has(`${x},${y},${z}`)) ||
          (id === 75 && (this.getMeta(x, y, z) & 4))
        ) {
          activeSeeds.push([x, y, z, 15]);
        }
        if (d >= radius) continue;
        for (const [dx, dy, dz] of dirs6) {
          const nx = x + dx, ny = y + dy, nz = z + dz;
          const k = `${nx},${ny},${nz}`;
          if (scanned.has(k) || ny < 1 || ny >= CHUNK_H) continue;
          const nid = this.getBlock(nx, ny, nz);
          if (nid === 55 || nid === 56 || nid === 57 || nid === 58 || nid === 59 || nid === 60 || nid === 61 || nid === 42 || nid === 43 || nid === 67 || nid === 75 || nid === 84 || nid === 85 || nid === 74 || nid === 213 || nid === 215 || nid === 216) {
            scanned.add(k);
            scanQueue.push([nx, ny, nz, d + 1]);
          }
        }
      }

      const poweredKeys = new Set();
      const runBfs = (seeds) => {
        for (const s of seeds) {
          q.push(s);
          visited.add(`${s[0]},${s[1]},${s[2]}`);
        }
        while (q.length > 0) {
          const [x, y, z, pwr] = q.shift();
          if (pwr <= 0) continue;
          for (const [dx, dy, dz] of dirs6) {
            const nx = x + dx, ny = y + dy, nz = z + dz;
            if (ny < 1 || ny >= CHUNK_H) continue;
            const nid = this.getBlock(nx, ny, nz);
            const nk = `${nx},${ny},${nz}`;
            if (nid === 60 || nid === 61 || nid === 42 || nid === 43 || nid === 67 || nid === 85 || nid === 74 || nid === 84 || nid === 213 || nid === 215 || nid === 216) {
              poweredKeys.add(nk);
            }
            if ((nid === 55 || nid === 56) && !visited.has(nk)) {
              visited.add(nk);
              poweredKeys.add(nk);
              q.push([nx, ny, nz, pwr - 1]);
            }
          }
        }
      };

      runBfs(activeSeeds);

      // Redstone Torch inverter pass: stays lit unless its supporting/adjacent block receives primary power
      const torchSeeds = [];
      for (const [tx, ty, tz] of torchPos) {
        const tk = `${tx},${ty},${tz}`;
        let inputPwr = poweredKeys.has(tk);
        if (!inputPwr) {
          const belowId = this.getBlock(tx, ty - 1, tz);
          if (belowId !== 0 && belowId !== 84) {
            for (const [dx, dy, dz] of dirs6) {
              const ak = `${tx + dx},${ty - 1 + dy},${tz + dz}`;
              const aid = this.getBlock(tx + dx, ty - 1 + dy, tz + dz);
              if (aid === 58 || aid === 56 || (aid === 75 && (this.getMeta(tx + dx, ty - 1 + dy, tz + dz) & 4)) || (aid === 59 && this._activePlates?.has(ak))) {
                inputPwr = true; break;
              }
            }
          }
        }
        const curM = this.getMeta(tx, ty, tz);
        const wantOff = inputPwr ? 4 : 0;
        if ((curM & 4) !== wantOff) this.setMeta(tx, ty, tz, (curM & 3) | wantOff, true);
        if (!inputPwr) torchSeeds.push([tx, ty, tz, 15]);
      }
      if (torchSeeds.length > 0) runBfs(torchSeeds);

      // Repeater directional boost pass (propagates 15 power forward along facing vector)
      const repFace = [[0, 1], [-1, 0], [0, -1], [1, 0]];
      const repSeeds = [];
      for (const [rx, ry, rz] of repeaterPos) {
        const rm = this.getMeta(rx, ry, rz);
        const dir = rm & 3;
        const [fx, fz] = repFace[dir];
        const bx = rx - fx, bz = rz - fz;
        const backId = this.getBlock(bx, ry, bz);
        const backPowered = poweredKeys.has(`${bx},${ry},${bz}`) || backId === 58 || (backId === 84 && !(this.getMeta(bx, ry, bz) & 4));
        const wantOn = backPowered ? 1 : 0;
        const nextMeta = (rm & 0b1011) | (wantOn ? 4 : 0);
        if (nextMeta !== rm) this.setMeta(rx, ry, rz, nextMeta, true);
        if (backPowered) {
          const nx = rx + fx, nz = rz + fz;
          const nk = `${nx},${ry},${nz}`;
          poweredKeys.add(nk);
          const nid = this.getBlock(nx, ry, nz);
          if ((nid === 55 || nid === 56) && !visited.has(nk)) repSeeds.push([nx, ry, nz, 15]);
        }
      }
      if (repSeeds.length > 0) runBfs(repSeeds);

      for (const [dx, dy, dz] of dispPos) {
        const dk = `${dx},${dy},${dz}`;
        const dm = this.getMeta(dx, dy, dz);
        const isP = poweredKeys.has(dk);
        const wasP = Boolean(dm & 8);
        if (isP !== wasP) {
          this.setMeta(dx, dy, dz, (dm & 7) | (isP ? 8 : 0), true);
          if (isP && dispOut) dispOut.push([dx, dy, dz, dm & 3]);
        }
      }

      let changes = 0;
      const setEdit = (x, y, z, id) => {
        if (this.getBlock(x, y, z) === id) return;
        this.setBlock(x, y, z, id, true);
        if (pendingEdits) pendingEdits[`${x},${y},${z}`] = id;
        changes++;
      };
      for (const [x, y, z] of dustPos) setEdit(x, y, z, poweredKeys.has(`${x},${y},${z}`) ? 56 : 55);
      for (const [x, y, z] of lampPos) setEdit(x, y, z, poweredKeys.has(`${x},${y},${z}`) ? 61 : 60);
      for (const k of scanned) {
        const parts = k.split(',').map(Number);
        const cur = this.getBlock(parts[0], parts[1], parts[2]);
        if (cur === 42 || cur === 43) {
          setEdit(parts[0], parts[1], parts[2], poweredKeys.has(k) ? 43 : 42);
        } else if (cur === 74) {
          const m = this.getMeta(parts[0], parts[1], parts[2]);
          const wantOpen = poweredKeys.has(k) ? 4 : 0;
          if ((m & 4) !== wantOpen) {
            this.setMeta(parts[0], parts[1], parts[2], (m & 3) | wantOpen, true);
            changes++;
          }
        } else if (cur === 67 && poweredKeys.has(k)) {
          setEdit(parts[0], parts[1], parts[2], 0);
          if (ignitedTntOut) ignitedTntOut.push([parts[0], parts[1], parts[2]]);
        }
      }

      // Piston push / retract
      const facingVec = [[0, 1], [-1, 0], [0, -1], [1, 0]];
      for (const [px, py, pz] of pistonPos) {
        const pm = this.getMeta(px, py, pz);
        const dir = pm & 3;
        const [fx, fz] = facingVec[dir];
        const isPowered = poweredKeys.has(`${px},${py},${pz}`);
        const hx = px + fx, hz = pz + fz;
        const headCur = this.getBlock(hx, py, hz);
        if (isPowered && headCur !== 86) {
          let freeK = -1;
          for (let k = 1; k <= 6; k++) {
            const bx = px + fx * k, bz = pz + fz * k;
            const bid = this.getBlock(bx, py, bz);
            if (bid === 0 || BLOCKS[bid]?.liquid || BLOCKS[bid]?.cross) { freeK = k; break; }
            if (bid === 12 || bid === 23 || bid === 85 || bid === 86 || bid === 94 || bid === 95) break;
          }
          if (freeK >= 1) {
            for (let k = freeK; k >= 2; k--) {
              const fromX = px + fx * (k - 1), fromZ = pz + fz * (k - 1);
              const toX = px + fx * k, toZ = pz + fz * k;
              const moveId = this.getBlock(fromX, py, fromZ);
              const moveMeta = this.getMeta(fromX, py, fromZ);
              setEdit(toX, py, toZ, moveId);
              if (moveMeta) this.setMeta(toX, py, toZ, moveMeta, true);
            }
            setEdit(hx, py, hz, 86);
            this.setMeta(hx, py, hz, dir, true);
            this.setMeta(px, py, pz, dir | 4, true);
            changes++;
          }
        } else if (!isPowered && headCur === 86) {
          setEdit(hx, py, hz, 0);
          this.setMeta(px, py, pz, dir, true);
          changes++;
        }
      }
      return changes;
    }

    growTreeAt(wx, wy, wz, saplingId = 54, pendingEdits = null) {
      const below = this.getBlock(wx, wy - 1, wz);
      if (below !== 1 && below !== 2 && below !== 50) return false;
      const setE = (x, y, z, id) => {
        this.setBlock(x, y, z, id, true);
        if (pendingEdits) pendingEdits[`${x},${y},${z}`] = id;
      };
      const isSpruce = saplingId === 82;
      const isBirch = saplingId === 81;
      const isCherry = saplingId === 323;
      const logId = isCherry ? 218 : (isSpruce ? 46 : (isBirch ? 19 : 6));
      const leafId = isCherry ? 219 : (isSpruce ? 47 : 7);
      const trunkH = (isSpruce ? 5 : 4) + (hash2(wx, wz, this.seed) & 1);
      for (let dy = 0; dy <= trunkH; dy++) setE(wx, wy + dy, wz, logId);
      const ls = wy + trunkH - (isSpruce ? 2 : 1);
      const lt = wy + trunkH + 2;
      for (let y = ls; y <= lt; y++) {
        const rad = isSpruce ? Math.max(0, Math.min(2, Math.floor((lt - y) * 0.75))) : (y >= wy + trunkH + 1 ? 1 : 2);
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            if (dx === 0 && dz === 0 && y <= wy + trunkH) continue;
            if (!isSpruce && Math.abs(dx) === 2 && Math.abs(dz) === 2 && y === ls) continue;
            if (this.getBlock(wx + dx, y, wz + dz) === 0) setE(wx + dx, y, wz + dz, leafId);
          }
        }
      }
      return true;
    }

    growOakTreeAt(wx, wy, wz, pendingEdits = null) {
      return this.growTreeAt(wx, wy, wz, 54, pendingEdits);
    }

    tryIgnitePortal(wx, wy, wz, pendingEdits = null) {
      // Check if an Obsidian block is below and ignite 2x3 portal frame if present, or light a vertical portal pane
      const setP = (x, y, z, id) => {
        this.setBlock(x, y, z, id, true);
        if (pendingEdits) pendingEdits[`${x},${y},${z}`] = id;
      };
      if (this.getBlock(wx, wy - 1, wz) !== 23) return false;
      // Check if surrounded by obsidian vertically along X or Z, or ignite 1x2 doorway on obsidian base
      let obsCount = 0;
      for (let dx = -2; dx <= 2; dx++) {
        for (let dy = -1; dy <= 3; dy++) {
          if (this.getBlock(wx + dx, wy + dy, wz) === 23) obsCount++;
          if (dx !== 0 && this.getBlock(wx, wy + dy, wz + dx) === 23) obsCount++;
        }
      }
      if (obsCount < 6) return false;
      setP(wx, wy, wz, 63);
      if (this.getBlock(wx, wy + 1, wz) === 0) setP(wx, wy + 1, wz, 63);
      return true;
    }

    tryActivateEndPortal(wx, wy, wz, pendingEdits = null) {
      if (this.getBlock(wx, wy, wz) !== 94) return false;
      this.setMeta(wx, wy, wz, this.getMeta(wx, wy, wz) | 4, true);
      // Scan nearby for a 3x3 air interior framed by 94s; if all present rim frames have bit 4, ignite 95!
      for (let ox = -3; ox <= 3; ox++) {
        for (let oz = -3; oz <= 3; oz++) {
          const cx = wx + ox, cz = wz + oz;
          let isRing = true, filled = 0;
          for (let dx = -2; dx <= 2 && isRing; dx++) {
            for (let dz = -2; dz <= 2; dz++) {
              const rim = Math.abs(dx) === 2 || Math.abs(dz) === 2;
              const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
              if (rim && !corner) {
                if (this.getBlock(cx + dx, wy, cz + dz) !== 94) { isRing = false; break; }
                if (this.getMeta(cx + dx, wy, cz + dz) & 4) filled++;
              }
            }
          }
          if (isRing && filled >= 4) {
            for (let dx = -1; dx <= 1; dx++) {
              for (let dz = -1; dz <= 1; dz++) {
                this.setBlock(cx + dx, wy, cz + dz, 95, true);
                if (pendingEdits) pendingEdits[`${cx + dx},${wy},${cz + dz}`] = 95;
              }
            }
            return true;
          }
        }
      }
      return false;
    }

    markIfLoaded(cx, cz) {
      const ck = VoxelWorld.chunkKey(cx, cz);
      if (this.chunks.has(ck)) this.pendingDirty.add(ck);
    }

    markDirtyWithNeighbors(cx, cz) {
      this.markIfLoaded(cx, cz);
      this.markIfLoaded(cx - 1, cz);
      this.markIfLoaded(cx + 1, cz);
      this.markIfLoaded(cx, cz - 1);
      this.markIfLoaded(cx, cz + 1);
    }

    pregenerateAround(px, pz, radius) {
      const pcx = Math.floor(px / CHUNK_W);
      const pcz = Math.floor(pz / CHUNK_W);
      for (let dx = -radius; dx <= radius; dx++) {
        for (let dz = -radius; dz <= radius; dz++) {
          if (!this.getChunk(pcx + dx, pcz + dz)) {
            this.generateChunk(pcx + dx, pcz + dz);
          }
        }
      }
    }

    loadRleChunk(cx, cz, rle, maxYHint = 1) {
      const data = new Uint8Array(CHUNK_W * CHUNK_H * CHUNK_W);
      let pos = 0;
      let maxY = maxYHint | 0;
      if (Array.isArray(rle)) {
        for (let i = 0; i + 1 < rle.length; i += 2) {
          const id = rle[i] & 0xff;
          const cnt = Math.min(rle[i + 1] | 0, data.length - pos);
          if (cnt <= 0) break;
          if (id !== 0) {
            data.fill(id, pos, pos + cnt);
            const endY = (pos + cnt - 1) >>> 8;
            if (endY > maxY) maxY = endY;
          }
          pos += cnt;
        }
      }
      const ck = VoxelWorld.chunkKey(cx, cz);
      const chunk = { cx, cz, data, meta: new Uint8Array((CHUNK_W * CHUNK_H * CHUNK_W) >> 1), maxY: Math.max(1, maxY) };
      this.chunks.set(ck, chunk);
      this.markDirtyWithNeighbors(cx, cz);
      return chunk;
    }

    unloadChunk(cx, cz) {
      const ck = VoxelWorld.chunkKey(cx, cz);
      this.pendingDirty.delete(ck);
      return this.chunks.delete(ck) ? ck : null;
    }

    streamChunks(px, pz, renderDist, maxGenPerFrame = 2, budgetMs = 3.5) {
      const pcx = Math.floor(px / CHUNK_W);
      const pcz = Math.floor(pz / CHUNK_W);
      if (
        this._missingComplete &&
        pcx === this._lastStreamCx &&
        pcz === this._lastStreamCz &&
        renderDist === this._lastStreamRd
      ) {
        return [];
      }

      const rdChanged = renderDist < this._lastStreamRd;
      const movedChunk = pcx !== this._lastStreamCx || pcz !== this._lastStreamCz;
      this._lastStreamCx = pcx;
      this._lastStreamCz = pcz;
      this._lastStreamRd = renderDist;

      const unloadDist = renderDist + 3;
      const removed = [];

      if (movedChunk || rdChanged) {
        for (const [ck, chunk] of this.chunks.entries()) {
          if (Math.abs(chunk.cx - pcx) > unloadDist || Math.abs(chunk.cz - pcz) > unloadDist) {
            this.chunks.delete(ck);
            this.pendingDirty.delete(ck);
            removed.push(ck);
          }
        }
      }
      if (this.remoteOnly) {
        return removed;
      }

      const missing = [];
      for (let dx = -renderDist; dx <= renderDist; dx++) {
        for (let dz = -renderDist; dz <= renderDist; dz++) {
          const cx = pcx + dx;
          const cz = pcz + dz;
          const ck = VoxelWorld.chunkKey(cx, cz);
          if (!this.getChunk(cx, cz) && !this._inFlight.has(ck)) {
            missing.push({ cx, cz, ck, d2: dx * dx + dz * dz });
          }
        }
      }
      if (missing.length === 0) {
        this._missingComplete = this._inFlight.size === 0;
        return removed;
      }

      missing.sort((a, b) => a.d2 - b.d2);
      if (this._worker) {
        const dispatchLimit = Math.max(0, 4 - this._inFlight.size);
        let dispatched = 0;
        for (let i = 0; i < missing.length && dispatched < dispatchLimit; i++) {
          const m = missing[i];
          this._inFlight.add(m.ck);
          this._worker.postMessage({ type: 'gen', cx: m.cx, cz: m.cz, dim: this.dimension });
          dispatched++;
        }
        this._missingComplete = false;
        return removed;
      }

      const nowFn = (typeof global.performance !== 'undefined' && global.performance.now)
        ? () => global.performance.now()
        : () => Date.now();
      const t0 = nowFn();
      const limit = Math.min(maxGenPerFrame, missing.length);
      let generated = 0;
      for (let i = 0; i < limit; i++) {
        if (i > 0 && nowFn() - t0 >= budgetMs) break;
        this.generateChunk(missing[i].cx, missing[i].cz);
        generated++;
      }
      this._missingComplete = generated >= missing.length;
      return removed;
    }

    raycast(ox, oy, oz, dx, dy, dz, maxDist = 5.0, includeLiquids = false) {
      let bx = Math.floor(ox);
      let by = Math.floor(oy);
      let bz = Math.floor(oz);

      const stepX = dx > 0 ? 1 : (dx < 0 ? -1 : 0);
      const stepY = dy > 0 ? 1 : (dy < 0 ? -1 : 0);
      const stepZ = dz > 0 ? 1 : (dz < 0 ? -1 : 0);

      const tDeltaX = stepX !== 0 ? Math.abs(1 / dx) : 1e30;
      const tDeltaY = stepY !== 0 ? Math.abs(1 / dy) : 1e30;
      const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dz) : 1e30;

      let tMaxX = stepX > 0 ? (bx + 1 - ox) * tDeltaX : (stepX < 0 ? (ox - bx) * tDeltaX : 1e30);
      let tMaxY = stepY > 0 ? (by + 1 - oy) * tDeltaY : (stepY < 0 ? (oy - by) * tDeltaY : 1e30);
      let tMaxZ = stepZ > 0 ? (bz + 1 - oz) * tDeltaZ : (stepZ < 0 ? (oz - bz) * tDeltaZ : 1e30);

      let nx = 0, ny = 1, nz = 0;
      let dist = 0;
      while (dist <= maxDist) {
        const id = this.getBlock(bx, by, bz);
        const b = BLOCKS[id];
        if (b && (b.solid || b.cross || b.shape || (includeLiquids && b.liquid))) {
          return { hit: true, x: bx, y: by, z: bz, nx, ny, nz, blockId: id };
        }
        if (tMaxX < tMaxY && tMaxX < tMaxZ) {
          dist = tMaxX;
          tMaxX += tDeltaX;
          bx += stepX;
          nx = -stepX; ny = 0; nz = 0;
        } else if (tMaxY < tMaxZ) {
          dist = tMaxY;
          tMaxY += tDeltaY;
          by += stepY;
          nx = 0; ny = -stepY; nz = 0;
        } else {
          dist = tMaxZ;
          tMaxZ += tDeltaZ;
          bz += stepZ;
          nx = 0; ny = 0; nz = -stepZ;
        }
      }
      return { hit: false };
    }
  }

  class PlayerPhysics {
    constructor() {
      this.x = 8.5;
      this.y = 45;
      this.z = 8.5;
      this.vy = 0;
      this.yaw = 0;
      this.pitch = 0;
      this.onGround = false;
      this.flying = false;
      this.selectedSlot = 0;
      this.eyeHeight = 1.62;
      this.halfW = 0.30;
      this.height = 1.80;
      this.fallStartY = null;
      this.lastFallDamage = 0;
      this.inWater = false;
      this.headInWater = false;
      this.inLava = false;
      this.onLadder = false;
      this.inBoat = false;
      this.hurtTilt = 0;
      this.touchingCactus = false;
      this.walkBobPhase = 0;
      this.inBoat = false;
      this.inMinecart = false;
      this.ridingHorse = false;
      this.statusSpeed = 1.0;
      this.moveSpeedNow = 0;
      this.gliding = false;
      this.glideBoost = 0;
    }

    boostElytra() {
      if (!this.gliding) return;
      this.glideBoost = 1.4;
      this.vy = Math.max(this.vy, 5.2);
    }

    addLook(dyaw, dpitch) {
      this.yaw = (this.yaw + dyaw) % 360;
      this.pitch = Math.max(-89.5, Math.min(89.5, this.pitch + dpitch));
    }

    getLookDir() {
      const yr = (this.yaw * Math.PI) / 180;
      const pr = (this.pitch * Math.PI) / 180;
      const cp = Math.cos(pr);
      return {
        x: -Math.sin(yr) * cp,
        y: -Math.sin(pr),
        z: Math.cos(yr) * cp
      };
    }

    collides(world, px, py, pz) {
      const minX = Math.floor(px - this.halfW);
      const maxX = Math.floor(px + this.halfW);
      const minY = Math.floor(py + 0.001);
      const maxY = Math.floor(py + this.height - 0.001);
      const minZ = Math.floor(pz - this.halfW);
      const maxZ = Math.floor(pz + this.halfW);
      for (let by = minY; by <= maxY; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          for (let bx = minX; bx <= maxX; bx++) {
            const b = BLOCKS[world.getBlock(bx, by, bz)];
            if (b && b.solid) return true;
          }
        }
      }
      return false;
    }

    wouldBlockOverlap(bx, by, bz) {
      return (
        this.x + this.halfW > bx && this.x - this.halfW < bx + 1 &&
        this.y + this.height > by && this.y < by + 1 &&
        this.z + this.halfW > bz && this.z - this.halfW < bz + 1
      );
    }

    update(dt, world, keys) {
      this.lastFallDamage = 0;
      if (dt <= 0 || dt > 0.1) dt = Math.min(dt || 0.016, 0.05);
      const cx = Math.floor(this.x / CHUNK_W);
      const cz = Math.floor(this.z / CHUNK_W);
      if (!world.getChunk(cx, cz)) return;

      const rad = (this.yaw * Math.PI) / 180;
      const fwdX = -Math.sin(rad);
      const fwdZ = Math.cos(rad);
      const rightX = -Math.cos(rad);
      const rightZ = -Math.sin(rad);

      let mx = 0, mz = 0;
      const ax = keys.analogX || 0;
      const ay = keys.analogY || 0;
      if (Math.abs(ax) > 0.05 || Math.abs(ay) > 0.05) {
        mx = fwdX * (-ay) + rightX * ax;
        mz = fwdZ * (-ay) + rightZ * ax;
        const len = Math.hypot(mx, mz);
        if (len > 1.0) { mx /= len; mz /= len; }
      } else {
        if (keys.forward) { mx += fwdX; mz += fwdZ; }
        if (keys.back)    { mx -= fwdX; mz -= fwdZ; }
        if (keys.right)   { mx += rightX; mz += rightZ; }
        if (keys.left)    { mx -= rightX; mz -= rightZ; }
        const len = Math.hypot(mx, mz);
        if (len > 1e-6) { mx /= len; mz /= len; }
      }

      const feetBlock = world.getBlock(Math.floor(this.x), Math.floor(this.y + 0.3), Math.floor(this.z));
      const midBlock = world.getBlock(Math.floor(this.x), Math.floor(this.y + 1.0), Math.floor(this.z));
      const headBlock = world.getBlock(Math.floor(this.x), Math.floor(this.y + this.eyeHeight), Math.floor(this.z));
      const inWater = BLOCKS[feetBlock]?.liquid && feetBlock !== 49;
      const inLava = feetBlock === 49 || headBlock === 49;
      const onLadder = feetBlock === 66 || midBlock === 66;
      const footAt = world.getBlock(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z));
      const onPoweredRail = feetBlock === 216 || footAt === 216;
      const onRail = onPoweredRail || feetBlock === 83 || footAt === 83;
      this.inWater = Boolean(inWater);
      this.headInWater = Boolean(BLOCKS[headBlock]?.liquid && headBlock !== 49);
      this.inLava = Boolean(inLava);
      this.onLadder = onLadder;
      if (this.onGround || this.flying || inWater || onLadder || !keys.hasElytra) {
        this.gliding = false;
      }
      if (this.glideBoost > 0) this.glideBoost = Math.max(0, this.glideBoost - dt);
      if (this.inBoat && (keys.sneak || (!inWater && this.onGround))) {
        this.inBoat = false;
      }
      if ((this.inMinecart || this.ridingHorse) && keys.sneak) {
        this.inMinecart = false;
        this.ridingHorse = false;
      }
      if (this.inMinecart && !onRail && this.onGround && Math.hypot(mx, mz) < 0.05) {
        // stay seated unless sneaking, or glide slower off-rail
      }
      this.touchingCactus =
        feetBlock === 45 ||
        world.getBlock(Math.floor(this.x + 0.36), Math.floor(this.y + 0.5), Math.floor(this.z)) === 45 ||
        world.getBlock(Math.floor(this.x - 0.36), Math.floor(this.y + 0.5), Math.floor(this.z)) === 45 ||
        world.getBlock(Math.floor(this.x), Math.floor(this.y + 0.5), Math.floor(this.z + 0.36)) === 45 ||
        world.getBlock(Math.floor(this.x), Math.floor(this.y + 0.5), Math.floor(this.z - 0.36)) === 45;

      const glideActive = this.gliding && keys.hasElytra && !this.onGround && !this.flying && !inWater;
      const pitchRad = (this.pitch * Math.PI) / 180;
      const glideSpd = glideActive ? (11.5 + Math.max(-2, Math.sin(pitchRad) * 9.0) + (this.glideBoost > 0 ? 10.5 : 0)) : 0;
      const baseSpd = this.flying
        ? (keys.sprint ? 16 : 9.5)
        : (glideActive
          ? glideSpd
          : (this.inMinecart ? (onPoweredRail ? 18.5 : (onRail ? 11.0 : 3.0)) : (this.ridingHorse ? 9.2 : (this.inBoat ? (inWater ? 8.5 : 3.2) : ((inWater || inLava) ? 2.6 : (onLadder ? 3.2 : (keys.sneak ? 2.0 : (keys.sprint ? 6.0 : 4.4))))))));
      const speed = baseSpd * (this.statusSpeed || 1.0);

      if (this.flying) {
        this.vy = (keys.jump ? speed * 0.75 : 0) - (keys.sneak ? speed * 0.75 : 0);
      } else if (glideActive) {
        const sink = -1.6 - Math.max(0, Math.sin(pitchRad) * 4.2);
        this.vy = this.glideBoost > 0 ? Math.max(this.vy, 3.2) : Math.max(sink, this.vy - 9.0 * dt);
        if (Math.abs(mx) + Math.abs(mz) < 0.05) { mx = fwdX; mz = fwdZ; }
      } else if (onLadder) {
        this.fallStartY = null;
        if (keys.jump || keys.forward) this.vy = 4.6;
        else if (keys.sneak) this.vy = 0;
        else this.vy = -1.6;
      } else if (this.inBoat && inWater) {
        this.fallStartY = null;
        this.vy = 1.6;
      } else if (inWater || inLava) {
        this.vy -= 6 * dt;
        if (keys.jump) this.vy = 3.6;
        this.vy = Math.max(-4, Math.min(4.5, this.vy));
      } else {
        this.vy = Math.max(-48, this.vy - 28 * dt);
        if (keys.jump && this.onGround) {
          this.vy = this.ridingHorse ? 10.2 : 8.4;
          this.onGround = false;
        }
      }

      const ledgeGuard = !this.flying && !inWater && keys.sneak && this.onGround;
      const oldX = this.x, oldZ = this.z;
      let blockedHoriz = false;
      const nx = this.x + mx * speed * dt;
      if (!this.collides(world, nx, this.y, this.z)) {
        if (!ledgeGuard || this.collides(world, nx, this.y - 0.6, this.z)) {
          this.x = nx;
        }
      } else if (this.onGround && !this.collides(world, nx, this.y + 0.52, this.z)) {
        const hitB = BLOCKS[world.getBlock(Math.floor(nx), Math.floor(this.y + 0.1), Math.floor(this.z))];
        if (hitB && (hitB.shape === 'slab' || hitB.shape === 'stairs')) {
          this.x = nx;
          this.y += 0.51;
        } else {
          blockedHoriz = true;
        }
      } else {
        blockedHoriz = true;
      }

      const nz = this.z + mz * speed * dt;
      if (!this.collides(world, this.x, this.y, nz)) {
        if (!ledgeGuard || this.collides(world, this.x, this.y - 0.6, nz)) {
          this.z = nz;
        }
      } else if (this.onGround && !this.collides(world, this.x, this.y + 0.52, nz)) {
        const hitB = BLOCKS[world.getBlock(Math.floor(this.x), Math.floor(this.y + 0.1), Math.floor(nz))];
        if (hitB && (hitB.shape === 'slab' || hitB.shape === 'stairs')) {
          this.z = nz;
          this.y += 0.51;
        } else {
          blockedHoriz = true;
        }
      } else {
        blockedHoriz = true;
      }

      if (
        blockedHoriz && (this.ridingHorse || (keys.autoJump && !keys.sneak)) && this.onGround && !this.flying &&
        !inWater && (mx * mx + mz * mz > 0.08)
      ) {
        if (!this.collides(world, this.x + mx * 0.45, this.y + 1.05, this.z + mz * 0.45)) {
          if (this.ridingHorse) {
            this.x += mx * 0.35; this.y += 1.01; this.z += mz * 0.35;
          } else {
            this.vy = 8.4;
            this.onGround = false;
          }
        }
      }

      const movedDist = Math.hypot(this.x - oldX, this.z - oldZ);
      this.moveSpeedNow = movedDist / Math.max(0.001, dt);
      if (this.onGround && movedDist > 0.001 && !this.flying) {
        this.walkBobPhase += movedDist * 2.2;
      }

      const ny = this.y + this.vy * dt;
      if (!this.collides(world, this.x, ny, this.z)) {
        this.y = ny;
        this.onGround = false;
        if (this.flying || inWater) {
          this.fallStartY = null;
        } else if (this.fallStartY === null || this.y > this.fallStartY) {
          this.fallStartY = this.y;
        }
      } else {
        if (this.vy < 0) {
          const wasAirborne = !this.onGround;
          this.y = Math.floor(this.y);
          this.onGround = true;
          if (!this.flying && !inWater && wasAirborne && this.fallStartY !== null) {
            const dist = this.fallStartY - this.y;
            if (dist > 3.5) this.lastFallDamage = Math.floor(dist - 3);
          }
          this.fallStartY = null;
        } else {
          this.fallStartY = null;
        }
        this.vy = 0;
      }

      if (this.y < -10) {
        const sp = world.findSafeSpawn();
        this.x = sp.x; this.y = sp.y; this.z = sp.z; this.vy = 0;
      }
    }
  }

  function yawToDir(yaw, towardPlayer = false) {
    const d = Math.round((((yaw % 360) + 360) % 360) / 90) & 3;
    return towardPlayer ? ((d + 2) & 3) : d;
  }

  function dirToOffset(dir) {
    if ((dir & 3) === 0) return [0, 1];
    if ((dir & 3) === 1) return [-1, 0];
    if ((dir & 3) === 2) return [0, -1];
    return [1, 0];
  }

  global.NarraWorld = {
    CHUNK_W,
    CHUNK_H,
    SEA_LEVEL,
    BLOCKS,
    ITEMS,
    RECIPES,
    SHAPED_CRAFTING,
    SMELT_RECIPES,
    SMITHING_UPGRADES,
    BREW_RECIPES,
    FUEL_VALUES,
    HOTBAR_BLOCKS,
    INVENTORY_BLOCKS,
    getItemDef,
    computeBreakInfo,
    matchCraftingGrid,
    yawToDir,
    dirToOffset,
    VoxelWorld,
    PlayerPhysics
  };
})(typeof window !== 'undefined' ? window : globalThis);
