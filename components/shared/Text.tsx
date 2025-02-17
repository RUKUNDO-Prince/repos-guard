import { Text as RNText } from 'react-native';

const variants = {
  h1: 'text-3xl font-bold',
  h2: 'text-2xl font-bold',
  h3: 'text-xl font-bold',
  body: 'text-base',
  caption: 'text-sm text-gray-500',
};

export const Text = ({ variant = 'body', className = '', children, ...props }) => (
  <RNText className={`${variants[variant]} ${className}`} {...props}>
    {children}
  </RNText>
);