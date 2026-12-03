import { Image, StyleSheet, View } from 'react-native';

const herbs = require('../../../../assets/herb-garden/herb-ui-sprite-reference.png');
const growth = require('../../../../assets/herb-garden/herb-growth-atlas.png');
const ornaments = require('../../../../assets/herb-garden/garden-ornament-atlas.png');
const teas = require('../../../../assets/herb-garden/garden-tea-atlas.png');
const herbCells = [
  'tia_to', 'diep_ca', 'bac_ha', 'huong_nhu',
  'sa', 'kinh_gioi', 'hung_que', 'co_ngot',
];
const inventoryCells = ['que', 'hoa_cuc', 'gung'];
const plantCells = new Map([
  ['tia_to', { growing: 3, ready: 4 }],
  ['diep_ca', { growing: 5, ready: 6 }],
  ['bac_ha', { growing: 7, ready: 8 }],
  ['que', { growing: 9, ready: 10 }],
  ['hoa_cuc', { growing: 11, ready: 12 }],
  ['gung', { growing: 13, ready: 14 }],
]);

export function HerbIcon({ herbId, size = 36 }: { herbId: string; size?: number }) {
  const cell = herbCells.indexOf(herbId);
  const supplement = inventoryCells.indexOf(herbId);
  if (cell < 0 && supplement < 0) return null;
  return <GardenSprite atlas={cell < 0 ? growth : herbs} cell={cell < 0 ? supplement : cell} size={size}
    testID={'herb-icon-' + herbId} />;
}

export function GardenPlant({ herbId, stage, size }: { herbId: string; stage: 'growing' | 'ready'; size: number }) {
  const cells = plantCells.get(herbId);
  if (!cells) return null;
  return <GardenSprite atlas={growth} cell={cells[stage]} size={size} testID={'garden-plant-' + stage + '-' + herbId} />;
}

const items = { seed: 0, basket: 1, branch: 3, sprig: 4, coin: 5, corner: 7, collapse: 8 };
const teaCells = ['tia_to', 'diep_ca', 'que', 'bac_ha', 'hoa_cuc', 'gung'];

export function GardenItemIcon({ item, size }: { item: keyof typeof items; size: number }) {
  return <GardenSprite atlas={ornaments} columns={3} cell={items[item]} size={size} />;
}

export function GardenTea({ herbId, size }: { herbId: string; size: number }) {
  const cell = teaCells.indexOf(herbId);
  return cell < 0 ? null : <GardenSprite atlas={teas} columns={3} cell={cell} size={size} testID={'garden-tea-' + herbId} />;
}

function GardenSprite({ atlas, columns = 4, cell, size, testID }: { atlas: number; columns?: number; cell: number; size: number; testID?: string }) {
  return (
    <View
      testID={testID}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.crop, { width: size, height: size }]}
    >
      <Image source={atlas} resizeMode="stretch" style={[styles.atlas, {
        width: columns * size, height: columns * size, left: -(cell % columns) * size, top: -Math.floor(cell / columns) * size,
      }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  crop: {
    flexShrink: 0,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  atlas: {
    position: 'absolute',
  },
});
