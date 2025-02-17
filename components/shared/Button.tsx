import { Text, TouchableOpacity } from 'react-native';

interface ButtonProps {
  onPress: () => void;
  title: string;
  variant?: 'primary' | 'secondary' | 'outline';
  disabled?: boolean;
}

export const Button = ({ onPress, title, variant = 'primary', disabled }: ButtonProps) => {
  const baseStyles = 'px-4 py-3 rounded-lg flex-row items-center justify-center';
  const variants = {
    primary: 'bg-primary',
    secondary: 'bg-secondary',
    outline: 'border-2 border-primary'
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      className={`${baseStyles} ${variants[variant]} ${disabled ? 'opacity-50' : ''}`}
    >
      <Text className={`font-medium ${variant === 'outline' ? 'text-primary' : 'text-white'}`}>
        {title}
      </Text>
    </TouchableOpacity>
  );
};