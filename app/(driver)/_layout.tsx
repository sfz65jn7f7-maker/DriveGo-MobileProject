import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { tabSymbol } from '@/components/common/tabSymbol';
import { useTabScreenOptions } from '@/hooks/useTabScreenOptions';
import { useIncomingRequests, useRequestAlerts } from '@/features/driver';
import { useDriverStore } from '@/features/driver/driver.store';

export default function DriverTabs() {
  const { t } = useTranslation();
  const screenOptions = useTabScreenOptions();
  // Alerte sonore à chaque nouvelle demande, quel que soit l'onglet ouvert
  useRequestAlerts();
  const online = useDriverStore((s) => s.online);
  const { data: requests } = useIncomingRequests();
  const badge = online && requests?.length ? requests.length : undefined;
  return (
    <Tabs screenOptions={screenOptions}>
      <Tabs.Screen name="dashboard" options={{ title: t('tabs.dashboard'), tabBarIcon: tabSymbol('gauge.with.needle.fill', 'gauge.with.needle') }} />
      <Tabs.Screen name="requests" options={{ title: t('tabs.requests'), tabBarIcon: tabSymbol('list.bullet.rectangle.fill', 'list.bullet.rectangle'), tabBarBadge: badge }} />
      <Tabs.Screen name="earnings" options={{ title: t('tabs.earnings'), tabBarIcon: tabSymbol('banknote.fill', 'banknote') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: tabSymbol('person.crop.circle.fill', 'person.crop.circle') }} />
      {/* Écrans accessibles mais absents de la barre du bas */}
      <Tabs.Screen name="documents" options={{ href: null, tabBarStyle: { display: 'none' } }} />
    </Tabs>
  );
}
