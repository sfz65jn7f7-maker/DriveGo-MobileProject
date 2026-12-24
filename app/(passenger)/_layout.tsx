import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { tabSymbol } from '@/components/common/tabSymbol';
import { useTabScreenOptions } from '@/hooks/useTabScreenOptions';

export default function PassengerTabs() {
  const { t } = useTranslation();
  const screenOptions = useTabScreenOptions();
  return (
    <Tabs screenOptions={screenOptions}>
      <Tabs.Screen name="home" options={{ title: t('tabs.home'), tabBarIcon: tabSymbol('house.fill', 'house') }} />
      <Tabs.Screen name="carpool" options={{ title: t('tabs.carpool'), tabBarIcon: tabSymbol('person.2.fill', 'person.2') }} />
      <Tabs.Screen name="activity" options={{ title: t('tabs.activity'), tabBarIcon: tabSymbol('clock.fill', 'clock') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: tabSymbol('person.crop.circle.fill', 'person.crop.circle') }} />
    </Tabs>
  );
}
