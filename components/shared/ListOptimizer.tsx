import { memo } from 'react';
import { FlatList } from 'react-native';

export const ListOptimizer = memo(({ data, renderItem, keyExtractor }) => (
  <FlatList
    data={data}
    renderItem={renderItem}
    keyExtractor={keyExtractor}
    removeClippedSubviews={true}
    maxToRenderPerBatch={10}
    windowSize={5}
    initialNumToRender={5}
  />
));