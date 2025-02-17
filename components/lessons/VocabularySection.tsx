import { View } from 'react-native';
import { Card } from '../shared/Card';
import { Text } from '../shared/Text';
import { VocabularyItem } from '../../types/course';

export const VocabularySection = ({ vocabulary }: { vocabulary: VocabularyItem[] }) => (
  <View>
    {vocabulary.map((item) => (
      <Card key={item.word} className="mb-4">
        <Text variant="h3" className="mb-2">{item.word}</Text>
        <Text className="mb-1">Translation: {item.translation}</Text>
        <Text className="text-gray-500">Pronunciation: {item.pronunciation}</Text>
      </Card>
    ))}
  </View>
);