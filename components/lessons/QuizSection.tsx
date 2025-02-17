import { useState } from 'react';
import { View } from 'react-native';
import { Exercise } from '../../types/course';
import { Button } from '../shared/Button';
import { Card } from '../shared/Card';

export const QuizSection = ({ exercises }: { exercises: Exercise[] }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  
  const currentExercise = exercises[currentIndex];
  
  const handleAnswer = (answer: string) => {
    setAnswers((prev) => ({
      ...prev,
      [currentExercise.id]: answer,
    }));
    
    if (currentIndex < exercises.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  return (
    <Card className="p-6">
      <Text variant="h2" className="mb-4">
        Question {currentIndex + 1} of {exercises.length}
      </Text>
      
      <Text className="mb-6">{currentExercise.question}</Text>
      
      {currentExercise.type === 'multiple_choice' && (
        <View>
          {currentExercise.options?.map((option) => (
            <Button
              key={option}
              title={option}
              variant="outline"
              onPress={() => handleAnswer(option)}
              className="mb-3"
            />
          ))}
        </View>
      )}
    </Card>
  );
}