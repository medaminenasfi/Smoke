import type { PropsWithChildren } from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';

import { typography } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

type AppTextProps = PropsWithChildren<
  TextProps & {
    variant?: keyof typeof typography;
  }
>;

export function AppText({
  children,
  style,
  variant = 'body',
  ...props
}: AppTextProps) {
  const colors = useAppColors();
  const fontWeight: TextStyle['fontWeight'] =
    variant === 'title' || variant === 'heading' ? '700' : '400';

  return (
    <Text
      {...props}
      accessibilityRole={
        props.accessibilityRole ??
        (variant === 'title' || variant === 'heading' ? 'header' : undefined)
      }
      style={[
        {
          color: colors.text,
          fontSize: typography[variant],
          fontWeight,
          lineHeight: typography[variant] * 1.4,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
