import { InteractionManager } from 'react-native';

export const runAfterInteractions = (task: () => void) => {
  InteractionManager.runAfterInteractions(() => {
    task();
  });
};