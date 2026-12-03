import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ImageBackground, Linking, Modal, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { GardenCommand, GardenSlot, GardenSlotId, GardenState, HerbAndTeaCatalog, HerbGardenGateway } from '../contracts/nongtrai.contracts';
import { GardenItemIcon, GardenPlant, GardenTea, HerbIcon } from './HerbIcon';
import { GardenAmbience } from './GardenAmbience';
import { playGardenSound, unlockGardenSound } from './gardenSounds';

type Tab = 'seeds' | 'materials' | 'products';
type Panel = 'bag' | 'collection' | null;
type Herb = HerbAndTeaCatalog['herbs'][number];
type Tea = HerbAndTeaCatalog['teas'][number];
type Props = { gateway: HerbGardenGateway; previewMode?: boolean; previewAdvance?: { seconds: number; onPress: () => void }; onBack?: () => void };

const farm = require('../../assets/herb-garden-background-farm-v3-garden.png');
const wideFarm = require('../../assets/herb-garden-background-landscape.png');
const farmAspect = 849 / 1853;
const wideFarmAspect = 1688 / 781;
const tabs = [
  { id: 'seeds', title: 'Hạt giống' },
  { id: 'materials', title: 'Nguyên liệu' },
  { id: 'products', title: 'Thành phẩm' },
] as const;
// Anchors follow the painted soil, including the wider front row in perspective.
const wideBedPositions = [
  { left: '25%', top: '40.2%', width: '14%', height: '13%' },
  { left: '43%', top: '40.2%', width: '14%', height: '13%' },
  { left: '61%', top: '40.2%', width: '14%', height: '13%' },
  { left: '22.4%', top: '60%', width: '16%', height: '15%' },
  { left: '42%', top: '60%', width: '16%', height: '15%' },
  { left: '61.6%', top: '60%', width: '16%', height: '15%' },
] as const;
const bedPositions = [
  { left: '8%', top: '39.7%', width: '24%', height: '7.9%' },
  { left: '38%', top: '39.7%', width: '24%', height: '7.9%' },
  { left: '68%', top: '39.7%', width: '24%', height: '7.9%' },
  { left: '5%', top: '50.9%', width: '25%', height: '9.1%' },
  { left: '37.5%', top: '50.9%', width: '25%', height: '9.1%' },
  { left: '70%', top: '50.9%', width: '25%', height: '9.1%' },
] as const;
const palette = { ink: '#FFF6DF', muted: '#B7C7C8', gold: '#F4CF80', navy: '#101E32' };
const serif = Platform.select({ web: '"Times New Roman", serif', ios: 'Times New Roman', default: 'serif' });
const sum = (counts: Record<string, number>) => Object.values(counts).reduce((total, count) => total + count, 0);
const commandId = () => 'preview-ui-' + Date.now() + '-' + Math.random().toString(36).slice(2);

function remaining(readyAt: string | null, serverNow: string) {
  if (!readyAt) return '';
  const seconds = Math.max(0, Math.ceil((Date.parse(readyAt) - Date.parse(serverNow)) / 1000));
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}

export function HerbGardenScreen({ gateway, previewMode = false, previewAdvance, onBack }: Props) {
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const [state, setState] = useState<GardenState | null>(null);
  const [catalog, setCatalog] = useState<HerbAndTeaCatalog | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [tab, setTab] = useState<Tab>('seeds');
  const [selectedSlot, setSelectedSlot] = useState<GardenSlotId | null>(null);
  const [selectedHerb, setSelectedHerb] = useState<string | null>(null);
  const [infoHerbId, setInfoHerbId] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const pending = useRef(false);
  const previousSlots = useRef<GardenState['slots'] | undefined>(undefined);

  function acceptState(next: GardenState) {
    setState((previous) => !previous || next.revision > previous.revision
      || (next.revision === previous.revision && next.serverNow >= previous.serverNow) ? next : previous);
  }

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [projection, list] = await Promise.all([gateway.getState(), gateway.getCatalog()]);
      if (!projection.ok || !list.ok) {
        setError('Không tải được khu vườn');
        return;
      }
      acceptState(projection.data);
      setCatalog(list.data);
    } catch {
      setError('Không tải được khu vườn');
    } finally {
      setLoading(false);
    }
  }, [gateway]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const timer = setInterval(() => {
      void gateway.getState().then((response) => {
        if (response.ok) acceptState(response.data);
      }).catch(() => {});
    }, 1000);
    return () => clearInterval(timer);
  }, [gateway]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!state) return;
    if (previousSlots.current?.some((slot, index) => slot.status === 'growing'
      && state.slots[index].status === 'ready' && state.slots[index].plantedAtServer === slot.plantedAtServer)) {
      playGardenSound('ready');
    }
    previousSlots.current = state.slots;
  }, [state]);

  function closePanel() {
    setPanel(null);
    setSelectedSlot(null);
    setInfoHerbId(null);
  }

  function dismissBag() {
    unlockGardenSound();
    playGardenSound('close');
    closePanel();
  }

  function openBag(slotId: GardenSlotId | null = null) {
    unlockGardenSound();
    playGardenSound('open');
    setSelectedSlot(slotId);
    setTab('seeds');
    setPanel('bag');
  }

  async function run(command: GardenCommand, success: string) {
    if (pending.current) return false;
    unlockGardenSound();
    pending.current = true;
    setBusy(true);
    try {
      const response = await gateway.execute(command);
      if (response.ok) {
        acceptState(response.data.state);
        setNotice(success);
        if (!response.data.replayed && command.type !== 'claim_unlock') playGardenSound(command.type);
        return true;
      }
      setNotice(response.error.message);
      if (response.error.retryable) void load();
      return false;
    } catch {
      setNotice('Không thể cập nhật khu vườn. Hãy thử lại.');
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (loading || error || !state || !catalog) {
    return (
      <SafeAreaView style={[styles.safe, styles.loading]}>
        {loading && <ActivityIndicator color={palette.gold} />}
        <Text style={styles.title}>{loading ? 'Đang tải khu vườn…' : error || 'Không tải được khu vườn'}</Text>
        {!loading && <Action title="Thử lại" onPress={() => void load()} />}
      </SafeAreaView>
    );
  }

  const revision = state.revision;
  const plantTarget = state.slots.find((slot) => slot.slotId === selectedSlot && slot.status === 'empty');
  const aspect = landscape ? wideFarmAspect : farmAspect;
  const artHeight = Math.max(stage.width / aspect, stage.height);
  const artWidth = artHeight * aspect;
  const portraitShift = !landscape && panel !== null ? stage.height * 0.10 : 0;
  const artTop = (stage.height - artHeight) / 2 - portraitShift;
  const plots = landscape ? wideBedPositions : bedPositions;
  const isMaterials = panel === 'bag' && tab === 'materials';
  const recipe = selectedHerb === null ? catalog.teas[0] : catalog.teas.find((entry) => entry.herbId === selectedHerb);
  const recipeHerbId = selectedHerb ?? recipe?.herbId;
  const recipeLeaves = recipe ? state.inventory.leaves[recipe.herbId] ?? 0 : 0;
  const infoHerb = infoHerbId ? catalog.herbs.find((entry) => entry.herbId === infoHerbId) : undefined;
  const infoKnowledge = infoHerb ? catalog.knowledge.find((entry) => entry.knowledgeEntryId === infoHerb.knowledgeEntryId) : undefined;

  async function plant(entry: Herb) {
    if (!plantTarget) return;
    const planted = await run({
      commandId: commandId(), expectedRevision: revision, type: 'plant_seed',
      payload: { slotId: plantTarget.slotId, seedId: entry.seedId },
    }, 'Đã trồng ' + entry.displayName + '.');
    if (planted) closePanel();
  }

  function harvest(slot: GardenSlot) {
    void run({
      commandId: commandId(), expectedRevision: revision, type: 'harvest', payload: { slotId: slot.slotId },
    }, 'Đã thu hoạch lá.');
  }

  function buy(entry: Herb) {
    void run({
      commandId: commandId(), expectedRevision: revision, type: 'buy_seed', payload: { seedId: entry.seedId, quantity: 1 },
    }, 'Đã mua 1 hạt ' + entry.displayName + '.');
  }

  function pack(entry: Tea) {
    void run({
      commandId: commandId(), expectedRevision: revision, type: 'craft_tea', payload: { herbId: entry.herbId, quantity: 1 },
    }, 'Đã đóng gói ' + entry.displayName + '.');
  }

  function sell(entry: Tea) {
    void run({
      commandId: commandId(), expectedRevision: revision, type: 'sell_tea',
      payload: { npcId: 'tea-counter', teaId: entry.teaId, quantity: 1 },
    }, 'Đã bán ' + entry.displayName + '.');
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View
        testID="farm-stage"
        style={styles.stage}
        onLayout={({ nativeEvent: { layout } }) => {
          setStage((previous) => previous.width === layout.width && previous.height === layout.height
            ? previous : { width: layout.width, height: layout.height });
        }}
      >
        {stage.width > 0 && stage.height > 0 && (
          <ImageBackground
            source={landscape ? wideFarm : farm}
            testID="farm-artwork"
            resizeMode="stretch"
            style={[styles.artwork, {
              width: artWidth, height: artHeight, left: (stage.width - artWidth) / 2, top: artTop,
            }]}
          >
            <GardenAmbience />
            {state.slots.map((slot, index) => {
              const name = catalog.herbs.find((entry) => entry.herbId === slot.herbId)?.displayName;
              const status = slot.status === 'empty' ? 'Trồng hạt'
                : slot.status === 'ready' ? 'Thu hoạch' : remaining(slot.readyAtServer, state.serverNow);
              const plantedAt = slot.plantedAtServer ? Date.parse(slot.plantedAtServer) : 0;
              const duration = slot.readyAtServer ? Date.parse(slot.readyAtServer) - plantedAt : 0;
              const growth = duration > 0 ? Math.max(0, Math.min(1, (Date.parse(state.serverNow) - plantedAt) / duration)) : 0;
              return (
                <Pressable
                  key={slot.slotId}
                  testID={'garden-bed-' + (index + 1)}
                  accessibilityRole="button"
                  accessibilityLabel={'Ô ' + (index + 1) + ' · ' + status + (name ? ' · ' + name : '')}
                  disabled={slot.status === 'growing' || busy}
                  style={[styles.bed, plots[index]]}
                  onPress={() => slot.status === 'empty' ? openBag(slot.slotId) : harvest(slot)}
                >
                  {slot.herbId && slot.status !== 'empty' && (
                    <View pointerEvents="none" style={slot.status === 'ready' ? styles.readyArt : styles.growingArt}>
                      <GardenPlant herbId={slot.herbId} stage={slot.status} size={slot.status === 'ready' ? 72 : 42} />
                    </View>
                  )}
                  {slot.status === 'empty' && <View style={styles.plotPlus}><Text style={styles.plusText}>+</Text></View>}
                  {slot.status === 'growing' && name && <Text numberOfLines={1} style={styles.cropName}>{name}</Text>}
                  <View style={[styles.plotPill, slot.status === 'growing' && styles.plotTimer]}>
                    {slot.status === 'ready' && <GardenItemIcon item="basket" size={18} />}
                    <Text numberOfLines={1} style={styles.bedText}>{slot.status === 'empty' ? 'Gieo hạt' : status}</Text>
                  </View>
                  {slot.status === 'growing' && <View style={styles.growthTrack}><View style={[styles.growthFill, { width: `${growth * 100}%` }]} /></View>}
                </Pressable>
              );
            })}
          </ImageBackground>
        )}
        <View style={[styles.hud, landscape && styles.hudLandscape, panel !== null && styles.hidden]} pointerEvents="box-none">
          {onBack && <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={onBack}
            style={[styles.back, landscape && styles.backLandscape]}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>}
          <View style={styles.titleFrame}>
            <View pointerEvents="none" style={styles.titleRim} />
            <GardenItemIcon item="branch" size={24} />
            <Text accessibilityRole="header" style={styles.farmTitle}>Vườn Đảo Mây</Text>
            <View style={styles.mirror}><GardenItemIcon item="branch" size={24} /></View>
          </View>
          <View style={styles.resources}>
            <Resource label="Lá" value={sum(state.inventory.leaves)} icon={<HerbIcon herbId="bac_ha" size={22} />} />
            <Resource label="Hạt giống" value={sum(state.inventory.seeds)} icon={<GardenItemIcon item="seed" size={22} />} />
            <Resource label="Xu" value={state.economy.coins} icon={<GardenItemIcon item="coin" size={21} />} />
            <Resource label="EXP" value={state.economy.xpTotal} icon="✦" />
          </View>
        </View>
        {panel === null && (
          <>
            {helpOpen && (
              <View testID="garden-help-panel" style={styles.helpPanel}>
                <View style={styles.helpTitleRow}>
                  <Text style={styles.helpMascot}>✦</Text>
                  <Text style={styles.helpTitle}>Lumi hướng dẫn</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel="Đóng hướng dẫn Lumi" onPress={() => setHelpOpen(false)} style={styles.helpClose}>
                    <Text style={styles.helpCloseText}>×</Text>
                  </Pressable>
                </View>
                <Text style={styles.helpLine}>Gieo hạt → cây lớn dần → thu hoạch lá.</Text>
                <Text style={styles.helpLine}>5 lá cùng loại → 1 gói trà.</Text>
                <Text style={styles.helpLine}>Bán nhanh nhận ít Xu; giữ trà để bán theo đơn vụ án được giá cao hơn.</Text>
              </View>
            )}
            <Pressable testID="garden-help-button" accessibilityRole="button" accessibilityLabel="Mở hướng dẫn Lumi" onPress={() => setHelpOpen((open) => !open)} style={styles.helpButton}>
              <Text style={styles.helpButtonText}>?</Text>
            </Pressable>
          </>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="Mở Túi làm vườn" onPress={() => openBag()} style={styles.dock}>
          <View pointerEvents="none" style={styles.titleRim} />
          <GardenItemIcon item="seed" size={35} />
          <View style={styles.dockRule} />
          <Text style={styles.dockTitle}>Túi làm vườn</Text>
          <View style={styles.chevron} />
        </Pressable>
      </View>
      {notice !== '' && panel === null && <Text accessibilityLiveRegion="polite" style={styles.toast}>{notice}</Text>}

      <Modal visible={panel !== null} transparent animationType="fade" onRequestClose={dismissBag}>
        <SafeAreaView style={[styles.modal, landscape && styles.modalLandscape]}>
          <Pressable testID="garden-bag-backdrop" accessible={false} style={StyleSheet.absoluteFill} onPress={dismissBag} />
          <View
            testID="garden-bag-panel"
            accessibilityViewIsModal
            style={[styles.sheet, { height: landscape ? height - 26 : Math.min(height * 0.76, 720) }, landscape && styles.sheetLandscape]}
          >
            <View pointerEvents="none" style={styles.sheetRim} />
            <View pointerEvents="none" style={styles.sheetCorner}><GardenItemIcon item="corner" size={46} /></View>
            <View pointerEvents="none" style={[styles.sheetCorner, styles.sheetCornerRight]}><GardenItemIcon item="corner" size={46} /></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Đóng Túi làm vườn" onPress={dismissBag} style={[styles.close, landscape && styles.closeLandscape]}>
              <GardenItemIcon item="collapse" size={45} />
            </Pressable>
            <View style={styles.sheetHeader}>
              <GardenItemIcon item="sprig" size={25} />
              <Text accessibilityRole="header" style={styles.sheetTitle}>{panel === 'bag' ? 'Túi làm vườn' : 'Bộ sưu tập & Kiến thức'}</Text>
              <View style={styles.mirror}><GardenItemIcon item="sprig" size={25} /></View>
            </View>
            {panel === 'bag' && (
              <View style={styles.tabs}>
                {tabs.map((item) => (
                  <Pressable
                    key={item.id} accessibilityRole="tab" aria-selected={tab === item.id}
                    onPress={() => setTab(item.id)} style={[styles.tab, tab === item.id && styles.activeTab]}
                  >
                    {tab === item.id && (
                      <View pointerEvents="none" style={styles.tabBevel}>
                        <View style={styles.tabHighlight} />
                      </View>
                    )}
                    <Text style={[styles.tabText, tab === item.id && styles.gold]}>{item.title}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {infoHerb && infoKnowledge && (
              <View testID="herb-knowledge-panel" style={styles.infoPanel}>
                <View style={styles.infoTopRow}>
                  <HerbIcon herbId={infoHerb.herbId} size={44} />
                  <View style={styles.infoHeadingCopy}>
                    <Text style={styles.infoTitle}>{infoHerb.displayName}</Text>
                    <Text style={styles.infoScientific}>{infoKnowledge.scientificName}</Text>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel="Đóng thông tin thảo mộc" onPress={() => setInfoHerbId(null)} style={styles.infoClose}>
                    <Text style={styles.infoCloseText}>×</Text>
                  </Pressable>
                </View>
                <ScrollView style={styles.infoScroll} contentContainerStyle={styles.infoContent}>
                  {infoKnowledge.habitat && <Text style={styles.infoLine}><Text style={styles.infoLabel}>Mọc ở đâu: </Text>{infoKnowledge.habitat}</Text>}
                  {infoKnowledge.traditionalUses && <Text style={styles.infoLine}><Text style={styles.infoLabel}>Dân gian dùng: </Text>{infoKnowledge.traditionalUses}</Text>}
                  {infoKnowledge.activeCompounds && <Text style={styles.infoLine}><Text style={styles.infoLabel}>Hoạt chất: </Text>{infoKnowledge.activeCompounds}</Text>}
                  <Text style={styles.infoLine}>{infoKnowledge.summary}</Text>
                  <Text style={styles.infoSafety}>{infoKnowledge.safetyCopy}</Text>
                  {infoKnowledge.sourceLabel && <Pressable accessibilityRole="link" accessibilityLabel={'Mở nguồn ' + infoKnowledge.sourceLabel} onPress={() => void Linking.openURL(infoKnowledge.citationUrl)}>
                    <Text style={styles.infoSource}>{infoKnowledge.sourceLabel} · Mở nguồn</Text>
                  </Pressable>}
                </ScrollView>
                <Action title="Đóng" compact onPress={() => setInfoHerbId(null)} />
              </View>
            )}
            <View style={[styles.sheetBody, landscape && isMaterials && styles.sheetBodyLandscape]}>
              <ScrollView key={panel + ':' + tab} style={styles.list} contentContainerStyle={styles.listContent}>
                {panel === 'collection' && (
                  <>
                    <Text style={styles.hint}>{state.collection.unlockedHerbIds.length}/{catalog.herbs.length} thảo mộc đã mở khóa</Text>
                    {catalog.herbs.map((entry) => {
                      const unlocked = state.collection.unlockedHerbIds.includes(entry.herbId);
                      const knowledge = catalog.knowledge.find((item) => item.knowledgeEntryId === entry.knowledgeEntryId);
                    return <Item key={entry.herbId} icon={unlocked ? <HerbIcon herbId={entry.herbId} size={46} /> : undefined} name={unlocked ? entry.displayName : 'Thảo mộc chưa mở khóa'}
                        detail={unlocked && knowledge ? knowledge.summary + '\n' + knowledge.safetyCopy : undefined} />;
                    })}
                    <Action title="Về Túi làm vườn" onPress={() => setPanel('bag')} />
                  </>
                )}
                {panel === 'bag' && tab === 'seeds' && (
                  <>
                    <Text style={styles.hint}>{plantTarget ? 'Chọn hạt cho ô ' + plantTarget.slotId.slice(-1) : 'Chạm một luống trống để chọn hạt trồng.'}</Text>
                    {catalog.herbs.filter((entry) => state.collection.unlockedHerbIds.includes(entry.herbId)).map((entry) => {
                      const count = state.inventory.seeds[entry.seedId] ?? 0;
                      const price = entry.unlock.coinPrice ?? 0;
                      return (
                      <View key={entry.herbId} testID={'garden-seed-' + entry.herbId} style={styles.seedRow}>
                        <HerbIcon herbId={entry.herbId} size={32} />
                        <View style={styles.seedMeta}>
                          <Text numberOfLines={1} style={styles.seedName}>{entry.displayName}</Text>
                          {price > 0 && <Text numberOfLines={1} style={styles.seedPrice}>{price} Xu / hạt</Text>}
                        </View>
                        <Text accessibilityLabel={entry.displayName + ' · Số lượng ' + count} style={styles.quantity}>×{count}</Text>
                        {plantTarget && <Action compact title="Trồng" label={'Trồng ' + entry.displayName} disabled={busy || count === 0} onPress={() => void plant(entry)} />}
                        {price > 0 && (
                          <View style={styles.buyActionGroup}>
                            <Action compact title="Mua" label={'Mua hạt ' + entry.displayName} disabled={busy || state.economy.coins < price} onPress={() => buy(entry)} />
                            <Pressable accessibilityRole="button" accessibilityLabel={'Xem thông tin ' + entry.displayName} onPress={() => setInfoHerbId(entry.herbId)} style={styles.infoButton}>
                              <Text style={styles.infoButtonText}>?</Text>
                            </Pressable>
                          </View>
                        )}
                      </View>
                      );
                    })}
                  </>
                )}
                {isMaterials && catalog.herbs.map((entry) => {
                  const leaves = state.inventory.leaves[entry.herbId] ?? 0;
                  const selected = recipeHerbId === entry.herbId;
                  return (
                    <Pressable key={entry.herbId} accessibilityRole="button" accessibilityLabel={'Chọn lá ' + entry.displayName}
                      accessibilityState={{ selected }} onPress={() => setSelectedHerb(entry.herbId)}
                      style={[styles.materialRow, selected && styles.selectedMaterial]}>
                      <HerbIcon herbId={entry.herbId} size={52} />
                      <Text style={[styles.itemTitle, styles.itemCopy]}>Lá {entry.displayName}</Text>
                      <Text accessibilityLabel={entry.displayName + ' · Số lượng ' + leaves} style={styles.quantity}>{leaves} lá</Text>
                      <Pressable accessibilityRole="button" accessibilityLabel={'Xem thông tin ' + entry.displayName} onPress={(event) => { event.stopPropagation(); setInfoHerbId(entry.herbId); }} style={styles.infoButton}>
                        <Text style={styles.infoButtonText}>?</Text>
                      </Pressable>
                    </Pressable>
                  );
                })}
                {panel === 'bag' && tab === 'products' && (
                  <>
                    {sum(state.inventory.teaPackages) === 0 && <Text style={styles.hint}>Chưa có túi trà.</Text>}
                    {catalog.teas.filter((entry) => state.inventory.teaPackages[entry.herbId] > 0).map((entry) => (
                    <Item key={entry.teaId} icon={<GardenTea herbId={entry.herbId} size={56} />} name={entry.displayName} quantity={state.inventory.teaPackages[entry.herbId]}>
                        <Action title={'Bán +' + entry.sellPriceCoins + ' Xu'} label={'Bán ' + entry.displayName}
                          disabled={busy} onPress={() => sell(entry)} />
                      </Item>
                    ))}
                  </>
                )}
              </ScrollView>
              {isMaterials && (
                <View testID="garden-recipe" style={[styles.recipe, landscape && styles.recipeLandscape]}>
                  <View pointerEvents="none" style={[styles.sheetRim, styles.recipeRim]} />
                  {recipe ? (
                    <>
                      <GardenTea herbId={recipe.herbId} size={landscape ? 76 : 92} />
                      <View style={styles.recipeCopy}>
                        <View style={styles.recipeHeading}>
                          <GardenItemIcon item="sprig" size={18} />
                          <Text style={styles.recipeTitle}>{recipe.displayName}</Text>
                          <View style={styles.mirror}><GardenItemIcon item="sprig" size={18} /></View>
                        </View>
                        <Text style={styles.recipeRatio}>{recipe.leavesRequired} lá cùng loại → 1 túi trà</Text>
                        <Text style={styles.recipeLeaves}>{recipeLeaves >= recipe.leavesRequired
                          ? 'Sau khi đóng gói còn ' + (recipeLeaves - recipe.leavesRequired) + ' lá'
                          : 'Còn lại ' + recipeLeaves + ' lá · cần ' + recipe.leavesRequired + ' lá'}</Text>
                        <Action title="Làm 1 túi trà" label={'Đóng gói ' + recipe.displayName} featured
                          disabled={busy || recipeLeaves < recipe.leavesRequired} onPress={() => pack(recipe)} />
                      </View>
                    </>
                  ) : <Text style={styles.hint}>Chưa có công thức trà cho loại lá này.</Text>}
                </View>
              )}
            </View>
            {notice !== '' && <Text accessibilityLiveRegion="polite" style={styles.inlineNotice}>{notice}</Text>}
            {panel === 'bag' && (
              <View style={styles.utilities}>
                <Action title="Bộ sưu tập" onPress={() => setPanel('collection')} />
                {previewMode && previewAdvance && <Action title={`Preview +${previewAdvance.seconds} giây`} onPress={previewAdvance.onPress} />}
              </View>
            )}
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function Resource({ label, value, icon }: { label: string; value: number; icon: string | React.ReactElement }) {
  return (
    <View style={styles.resource} accessibilityLabel={label + ' ' + value}>
      {typeof icon === 'string' ? <Text accessible={false} style={styles.resourceIcon}>{icon}</Text> : icon}
      <View>
        <Text style={styles.value}>{value}</Text>
        <Text style={styles.resourceLabel}>{label}</Text>
      </View>
    </View>
  );
}

function Action({ title, label, featured = false, compact = false, disabled = false, onPress }: { title: string; label?: string; featured?: boolean; compact?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [styles.button, featured && styles.featuredButton, compact && styles.compactButton, disabled && styles.disabled, pressed && styles.pressed]}>
      <Text style={[styles.buttonText, featured && styles.featuredText]}>{title}</Text>
    </Pressable>
  );
}

function Item({ icon, name, quantity, detail, children }: { icon?: React.ReactElement; name: string; quantity?: number; detail?: string; children?: React.ReactNode }) {
  return (
    <View style={styles.item}>
      <View style={styles.itemMain}>
        {icon}
        <View style={styles.itemCopy}>
          <Text style={styles.itemTitle}>{name}</Text>
          {detail && <Text style={styles.itemDetail}>{detail}</Text>}
        </View>
        {quantity !== undefined && <Text accessibilityLabel={name + ' · Số lượng ' + quantity} style={styles.quantity}>×{quantity}</Text>}
      </View>
      {children && <View style={styles.itemActions}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, minHeight: Platform.OS === 'web' ? '100vh' as never : undefined, backgroundColor: '#0A1423' },
  loading: { justifyContent: 'center', alignItems: 'center', gap: 16, padding: 18 },
  title: { color: palette.ink, fontSize: 17, fontWeight: '800' },
  hud: { position: 'absolute', top: 23, left: 14, right: 14, alignItems: 'center', gap: 9 },
  hudLandscape: { top: 9, maxWidth: 740, width: '94%', left: undefined, right: undefined, alignSelf: 'center', flexDirection: 'row', gap: 18 },
  back: { position: 'absolute', left: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderWidth: 2, borderColor: '#D9A656', backgroundColor: '#111B34' },
  backLandscape: { position: 'relative' },
  backText: { color: palette.gold, fontSize: 34, lineHeight: 38 },
  titleFrame: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 15, borderWidth: 2,
    borderRadius: 24, borderColor: '#D9A656', backgroundColor: '#111B34', shadowColor: '#08091A', shadowOpacity: 0.9, shadowRadius: 7, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  titleRim: { ...StyleSheet.absoluteFillObject, margin: 2, borderWidth: 1, borderColor: '#785D43', borderRadius: 20 },
  farmTitle: { color: palette.ink, fontFamily: serif, fontSize: 23, fontWeight: '700', textShadowColor: '#0D1224', textShadowRadius: 4 },
  mirror: { transform: [{ scaleX: -1 }] },
  resources: { flexDirection: 'row', gap: 5, alignSelf: 'stretch', flexGrow: 1 },
  resource: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 37, paddingHorizontal: 5, borderRadius: 9,
    backgroundColor: 'rgba(16,28,48,0.94)', borderWidth: 1, borderColor: '#B89150' },
  resourceIcon: { fontSize: 14, color: palette.gold },
  value: { fontSize: 13, fontWeight: '900', color: palette.ink },
  resourceLabel: { fontSize: 9, color: palette.muted },
  stage: { flex: 1, width: '100%', overflow: 'hidden', alignItems: 'center' },
  hidden: { opacity: 0 },
  artwork: { position: 'absolute' },
  bed: { position: 'absolute', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 3, paddingBottom: 3, gap: 2 },
  readyArt: { position: 'absolute', bottom: 21 },
  growingArt: { position: 'absolute', bottom: 36 },
  plotPlus: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: '#EDBC66', backgroundColor: '#11636F', alignItems: 'center', justifyContent: 'center', marginBottom: 3 },
  plusText: { color: palette.ink, fontSize: 20, lineHeight: 21, fontWeight: '700' },
  plotPill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minWidth: '80%', paddingHorizontal: 3, paddingVertical: 3, borderWidth: 1.5, borderColor: '#F0C173', borderRadius: 12, backgroundColor: '#116B75' },
  plotTimer: { backgroundColor: '#131F37', paddingVertical: 0 },
  bedText: { color: palette.ink, fontFamily: serif, fontSize: 11, fontWeight: '700', textShadowColor: '#081722', textShadowRadius: 3 },
  cropName: { color: palette.ink, fontSize: 9, fontFamily: serif, backgroundColor: '#101D33', borderRadius: 4, paddingHorizontal: 4 },
  growthTrack: { width: '68%', height: 4, borderWidth: 1, borderColor: '#D9A656', borderRadius: 3, backgroundColor: '#122039', overflow: 'hidden' },
  growthFill: { height: '100%', backgroundColor: '#5CE3D9' },
  gold: { color: palette.gold },
  dock: { position: 'absolute', bottom: 15, flexDirection: 'row', alignItems: 'center', gap: 12, width: '88%', maxWidth: 550, paddingHorizontal: 12,
    minHeight: 48, backgroundColor: '#141F3A', borderWidth: 2, borderColor: '#E6B86D', borderRadius: 18, shadowColor: '#05070F', shadowOpacity: 0.85, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
  dockRule: { height: 28, width: 1, backgroundColor: '#A47D45' },
  dockTitle: { flex: 1, color: palette.ink, fontFamily: serif, fontSize: 21, fontWeight: '700' },
  chevron: { width: 13, height: 13, borderTopWidth: 2, borderLeftWidth: 2, borderColor: palette.gold, transform: [{ rotate: '45deg' }, { translateY: 3 }], marginRight: 3 },
  button: { minHeight: 44, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 9, backgroundColor: '#1C3448', borderWidth: 1, borderColor: '#578A84' },
  buttonText: { fontSize: 12, fontWeight: '800', color: palette.ink },
  compactButton: { minWidth: 44, paddingHorizontal: 7 },
  featuredButton: { borderRadius: 22, borderColor: '#E7B76A', borderWidth: 1.5, backgroundColor: '#087276' },
  featuredText: { fontFamily: serif, fontSize: 16 },
  disabled: { opacity: 0.43 },
  pressed: { opacity: 0.78 },
  toast: { position: 'absolute', alignSelf: 'center', bottom: 60, paddingVertical: 8, paddingHorizontal: 12, color: palette.ink, backgroundColor: palette.navy, borderRadius: 8 },
  helpButton: { position: 'absolute', right: 14, bottom: 78, width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#F0C173', backgroundColor: '#142A44', shadowColor: '#030915', shadowOpacity: 0.8, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 7, zIndex: 5 },
  helpButtonText: { color: palette.gold, fontSize: 25, fontWeight: '900', lineHeight: 28 },
  helpPanel: { position: 'absolute', right: 14, bottom: 128, width: '82%', maxWidth: 390, padding: 11, borderRadius: 15, borderWidth: 1.5, borderColor: '#E4B66C', backgroundColor: '#102238EE', shadowColor: '#020611', shadowOpacity: 0.9, shadowRadius: 12, shadowOffset: { width: 0, height: 3 }, elevation: 9, zIndex: 4, gap: 4 },
  helpTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  helpMascot: { width: 27, height: 27, textAlign: 'center', lineHeight: 27, borderRadius: 14, backgroundColor: '#0C7575', color: '#FFF6C8', fontSize: 16 },
  helpTitle: { flex: 1, color: palette.gold, fontFamily: serif, fontSize: 18, fontWeight: '700' },
  helpClose: { width: 27, height: 27, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1, borderColor: '#578A84' },
  helpCloseText: { color: palette.ink, fontSize: 19, lineHeight: 21 },
  helpLine: { color: palette.ink, fontSize: 12, lineHeight: 17 },
  modal: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(4,10,20,0.04)', zIndex: 20 },
  modalLandscape: { justifyContent: 'center', paddingHorizontal: 16, backgroundColor: 'rgba(4,10,20,0.42)' },
  sheet: { width: '100%', maxWidth: 520, backgroundColor: '#101E30', paddingHorizontal: 12, paddingTop: 19, paddingBottom: 8,
    borderRadius: 25, borderWidth: 2, borderColor: '#C3954F', borderTopColor: '#FFDB8D', borderBottomColor: '#8F5C2C',
    shadowColor: '#030915', shadowOpacity: 0.95, shadowRadius: 16, shadowOffset: { width: 0, height: -4 }, elevation: 12, zIndex: 21,
    ...Platform.select({ web: {
      backgroundImage: 'radial-gradient(ellipse at 50% 0%, #263C55 0%, transparent 55%), linear-gradient(160deg, #14293D 0%, #0A1526 63%, #142C40 100%)',
      boxShadow: '0 14px 34px #020611CC, 0 0 0 1px #4D2D1A, inset 0 2px 2px #FFF0B288, inset 0 0 0 4px #080E1B, inset 0 -13px 32px #020611B3',
    } }),
  },
  sheetRim: { position: 'absolute', top: 3, right: 3, bottom: 3, left: 3, borderRadius: 21,
    borderWidth: 1, borderColor: '#86613F', borderTopColor: '#D4A96B', borderBottomColor: '#422E27' },
  sheetLandscape: { maxWidth: 730, paddingTop: 33 },
  sheetCorner: { position: 'absolute', top: 4, left: 4,
    ...Platform.select({ web: { filter: 'drop-shadow(0px 2px 2px #050916)' } }),
  },
  sheetCornerRight: { left: undefined, right: 4, transform: [{ scaleX: -1 }] },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, minHeight: 42, paddingHorizontal: 38 },
  sheetTitle: { color: palette.gold, fontFamily: serif, fontWeight: '700', fontSize: 27, lineHeight: 34,
    flexShrink: 1, textAlign: 'center', textShadowColor: '#030912', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 3 },
  close: { position: 'absolute', alignSelf: 'center', top: -19, zIndex: 2, minWidth: 50, minHeight: 44, alignItems: 'center', justifyContent: 'center',
    borderColor: '#EBC17D', borderWidth: 1.5, backgroundColor: '#142135', borderRadius: 18,
    ...Platform.select({ web: { boxShadow: '0 3px 7px #020611CC, inset 0 1px 2px #FFE3A788, inset 0 -4px 8px #050A16' } }),
  },
  closeLandscape: { top: -9 },
  tabs: { flexDirection: 'row', borderRadius: 19, borderWidth: 1, borderColor: '#796643', borderTopColor: '#AC9166',
    backgroundColor: '#101B2C', overflow: 'hidden', marginBottom: 8,
    ...Platform.select({ web: {
      backgroundImage: 'linear-gradient(180deg, #243449, #0A1322 82%)',
      boxShadow: '0 3px 8px #030813C9, inset 0 1px 2px #D0DDE12E, inset 0 -2px 2px #050916',
    } }),
  },
  tab: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  activeTab: { backgroundColor: '#0D646B', borderTopLeftRadius: 15, borderTopRightRadius: 15,
    ...Platform.select({ web: {
      backgroundImage: 'radial-gradient(ellipse at 50% 0%, #32B4A377, transparent 76%), linear-gradient(180deg, #177F80 0%, #0D5964 52%, #063C49 100%)',
      boxShadow: 'inset 0 2px 3px #90FBE092, inset 0 -2px 8px #022B3BAA, 0 0 14px #27ACAC48',
    } }),
  },
  tabBevel: { ...StyleSheet.absoluteFillObject, borderTopLeftRadius: 15, borderTopRightRadius: 15,
    borderWidth: 1, borderColor: '#23888A', borderTopColor: '#72DDC8', borderBottomColor: '#073F4C' },
  tabHighlight: { position: 'absolute', left: '12%', right: '12%', bottom: 1, height: 2, borderRadius: 2, backgroundColor: '#A4FFEE',
    ...Platform.select({ web: { boxShadow: '0 0 7px 1px #4CFED8C9' } }),
  },
  tabText: { color: palette.ink, fontFamily: serif, fontSize: 16, lineHeight: 22, fontWeight: '700' },
  sheetBody: { flex: 1, minHeight: 0, gap: 8 },
  sheetBodyLandscape: { flexDirection: 'row', alignItems: 'stretch' },
  list: { flex: 1, minHeight: 0, minWidth: 0 },
  listContent: { gap: 7, paddingTop: 5, paddingBottom: 4 },
  hint: { color: palette.muted, fontSize: 12, lineHeight: 17 },
  item: { padding: 7, backgroundColor: '#152435', borderRadius: 12, borderWidth: 1, borderColor: '#46576A' },
  seedRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 7,
    backgroundColor: '#152435', borderRadius: 10, borderWidth: 1, borderColor: '#46576A' },
  seedMeta: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  seedName: { color: palette.ink, fontFamily: serif, fontSize: 16, lineHeight: 22, fontWeight: '700', flexShrink: 1 },
  seedPrice: { color: palette.muted, fontSize: 11, lineHeight: 16 },
  buyActionGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  materialRow: { minHeight: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 8, borderRadius: 10, borderWidth: 1, borderColor: '#405164', backgroundColor: '#122131' },
  selectedMaterial: { borderColor: '#64D8C7', backgroundColor: '#154149', shadowColor: '#4AECD1', shadowOpacity: 0.28, shadowRadius: 7, shadowOffset: { width: 0, height: 0 } },
  itemMain: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  itemCopy: { flex: 1 },
  itemTitle: { color: palette.ink, fontFamily: serif, fontSize: 18, lineHeight: 24, fontWeight: '700' },
  itemDetail: { color: palette.muted, fontSize: 11, lineHeight: 16, marginTop: 2 },
  quantity: { color: palette.gold, fontFamily: serif, fontSize: 18, lineHeight: 24, fontWeight: '700' },
  infoButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D9A656', backgroundColor: '#102C3E' },
  infoButtonText: { color: palette.gold, fontSize: 17, fontWeight: '900' },
  infoPanel: { marginBottom: 8, padding: 10, backgroundColor: '#14283A', borderRadius: 14, borderWidth: 1.5, borderColor: '#D9A656', gap: 7 },
  infoTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoHeadingCopy: { flex: 1, minWidth: 0 },
  infoTitle: { color: palette.gold, fontFamily: serif, fontSize: 20, fontWeight: '700' },
  infoScientific: { color: palette.muted, fontSize: 11, fontStyle: 'italic' },
  infoClose: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 1, borderColor: '#578A84' },
  infoCloseText: { color: palette.ink, fontSize: 22, lineHeight: 24 },
  infoScroll: { maxHeight: 190 },
  infoContent: { gap: 5 },
  infoLine: { color: palette.ink, fontSize: 12, lineHeight: 17 },
  infoLabel: { color: palette.gold, fontWeight: '800' },
  infoSafety: { color: '#B9D6C7', fontSize: 11, lineHeight: 16, fontStyle: 'italic' },
  infoSource: { color: '#8DE2D1', fontSize: 10, lineHeight: 14 },
  itemActions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 6, marginTop: 5 },
  recipe: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 7, borderRadius: 17, borderWidth: 1.5,
    borderColor: '#DBA75C', borderTopColor: '#F7CA81', backgroundColor: '#132435', gap: 6,
    ...Platform.select({ web: {
      backgroundImage: 'radial-gradient(ellipse at 18% 44%, #33404B 0%, transparent 47%), linear-gradient(155deg, #20364B, #0C192C 73%)',
      boxShadow: '0 4px 9px #020611B3, inset 0 1px 2px #FFDC9266, inset 0 -5px 16px #050C17B3',
    } }),
  },
  recipeRim: { borderRadius: 13 },
  recipeLandscape: { width: '46%', alignSelf: 'stretch', justifyContent: 'center' },
  recipeCopy: { flex: 1, minWidth: 0, gap: 4 },
  recipeHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  recipeTitle: { color: palette.gold, fontFamily: serif, fontSize: 21, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  recipeRatio: { color: palette.ink, fontFamily: serif, fontSize: 12, textAlign: 'center', borderWidth: 1, borderColor: '#A68046', borderRadius: 12, padding: 3 },
  recipeLeaves: { color: palette.ink, fontFamily: serif, fontSize: 12, fontStyle: 'italic', textAlign: 'center' },
  utilities: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 5, marginTop: 8 },
  inlineNotice: { color: palette.gold, fontSize: 12, paddingTop: 5 },
});
