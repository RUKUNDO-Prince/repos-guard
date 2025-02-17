import { View, ScrollView } from 'react-native';
import { useAuth } from '../../../hooks/useAuth';
import { Button } from '../../../components/shared/Button';
import { ProfileStats } from '../../../components/profile/ProfileStats';
import { AchievementsList } from '../../../components/profile/AchievementsList';

export default function ProfileScreen() {
  const { user, logout } = useAuth();

  return (
    <ScrollView className="flex-1 bg-background">
      <View className="p-4">
        <Text variant="h1" className="mb-6">{user.name}</Text>
        
        <ProfileStats />
        <AchievementsList />
        
        <Button 
          title="Logout"
          variant="outline"
          onPress={logout}
          className="mt-6"
        />
      </View>
    </ScrollView>
  );
}