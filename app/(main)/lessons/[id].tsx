import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useLessonData } from '../../../hooks/useLessonData';
import { VocabularySection } from '../../../components/lessons/VocabularySection';
import { GrammarSection } from '../../../components/lessons/GrammarSection';
import { QuizSection } from '../../../components/lessons/QuizSection';
import { LoadingScreen } from '../../../components/shared/LoadingScreen';

export default function LessonScreen() {
  const { id } = useLocalSearchParams();
  const { data: lesson, isLoading } = useLessonData(id as string);
  const [currentSection, setCurrentSection] = useState('vocabulary');

  if (isLoading) {
    return <LoadingScreen />;
  }

  return (
    <ScrollView className="flex-1 bg-background">
      <View className="p-4">
        <Text variant="h1" className="mb-6">{lesson.title}</Text>
        
        <TabBar
          tabs={['vocabulary', 'grammar', 'quiz']}
          currentTab={currentSection}
          onTabChange={setCurrentSection}
        />

        {currentSection === 'vocabulary' && (
          <VocabularySection vocabulary={lesson.content.vocabulary} />
        )}
        {currentSection === 'grammar' && (
          <GrammarSection grammar={lesson.content.grammar} />
        )}
        {currentSection === 'quiz' && (
          <QuizSection exercises={lesson.content.exercises} />
        )}
      </View>
    </ScrollView>
  );
}