import { useState } from 'react';
import { Image, ImageProps } from 'react-native';

export const OptimizedImage = ({ onLoad, ...props }: ImageProps) => {
  const [loading, setLoading] = useState(true);

  return (
    <Image
      {...props}
      onLoad={(e) => {
        setLoading(false);
        onLoad?.(e);
      }}
      className={`${props.className} ${loading ? 'opacity-0' : 'opacity-100'}`}
    />
  );
};