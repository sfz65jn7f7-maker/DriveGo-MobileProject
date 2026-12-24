import { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/common/Screen';
import { Logo } from '@/components/brand/Logo';
import { ROUTES } from '@/constants/routes';
import { layout, radius, spacing, useTheme } from '@/theme';

const SLIDES = [
  { key: 'slide1', icon: 'banknote.fill' },
  { key: 'slide2', icon: 'location.fill' },
  { key: 'slide3', icon: 'person.2.fill' },
] as const;

/** Présentation : grands titres à gauche, une étape par page, barres d'avancement en bas (style « stories »). */
export default function Welcome() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList>(null);
  const [index, setIndex] = useState(0);

  const pageWidth = Math.min(width, layout.maxContentWidth) - layout.screenPadding * 2;
  const isLast = index === SLIDES.length - 1;

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
    if (next !== index) void Haptics.selectionAsync();
    setIndex(next);
  };

  const skip = () => router.push(ROUTES.onboarding.permissions);
  const goNext = () => {
    if (isLast) skip();
    else listRef.current?.scrollToIndex({ index: index + 1 });
  };

  return (
    <Screen>
      <View style={styles.top}>
        <View style={styles.brand}>
          <Logo size={32} />
          <AppText variant="subheading">{t('common.appName')}</AppText>
        </View>
        {!isLast ? (
          <Pressable onPress={skip} hitSlop={12} accessibilityRole="button">
            <AppText variant="label" color="textSecondary">{t('common.skip')}</AppText>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(s) => s.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        getItemLayout={(_, i) => ({ length: pageWidth, offset: pageWidth * i, index: i })}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width: pageWidth }]}>
            <View style={[styles.tile, { backgroundColor: colors.fill }]}>
              <Icon name={item.icon} size={44} color={colors.text} weight="semibold" />
              <View style={[styles.live, { backgroundColor: colors.brand, borderColor: colors.background }]} />
            </View>
            <AppText variant="title" style={styles.hero}>
              {t(`onboarding.${item.key}Title`)}
            </AppText>
            <AppText color="textSecondary" style={styles.desc}>
              {t(`onboarding.${item.key}Desc`)}
            </AppText>
          </View>
        )}
      />

      <View style={styles.progress} accessibilityLabel={`${index + 1} / ${SLIDES.length}`}>
        {SLIDES.map((s, i) => (
          <View key={s.key} style={[styles.bar, { backgroundColor: i <= index ? colors.text : colors.fill }]} />
        ))}
      </View>

      <View style={styles.footer}>
        <Button label={isLast ? t('common.start') : t('common.next')} onPress={goNext} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: layout.headerHeight },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  slide: { justifyContent: 'flex-end', paddingBottom: spacing.xxl },
  tile: {
    width: 96,
    height: 96,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxl,
  },
  // Petite pastille bleue « en direct » : le seul bleu de l'écran
  live: { position: 'absolute', top: 14, end: 14, width: 14, height: 14, borderRadius: 7, borderWidth: 3 },
  hero: { fontSize: 44, lineHeight: 48, letterSpacing: -1.4 },
  desc: { marginTop: spacing.md, maxWidth: 320 },
  progress: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.xl },
  bar: { flex: 1, height: 3, borderRadius: radius.pill },
  footer: { paddingBottom: spacing.lg },
});
