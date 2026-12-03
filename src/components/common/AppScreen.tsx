import type { ComponentProps, PropsWithChildren } from 'react';
import { useEffect, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useSegments } from 'expo-router';

import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

import { AppText } from './AppText';

type AppScreenProps = PropsWithChildren<{
  title: string;
  description?: string;
}>;

export function AppScreen({ children, description, title }: AppScreenProps) {
  const colors = useAppColors();
  const segments = useSegments();
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const guide = getPageGuide(title);
  const isHomePage = title === 'Today';
  const pageIcon = getPageIcon(title);
  const [entrance] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.spring(entrance, {
      toValue: 1,
      damping: 16,
      stiffness: 150,
      mass: 0.7,
      useNativeDriver: true,
    }).start();
  }, [entrance]);

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else if (segments[0] === '(auth)') {
      router.replace('/(auth)/login');
    } else {
      router.replace('/(tabs)');
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View
          style={[
            styles.heading,
            {
              opacity: entrance,
              transform: [
                {
                  translateY: entrance.interpolate({
                    inputRange: [0, 1],
                    outputRange: [10, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View
            style={[
              styles.headingRow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {!isHomePage ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Return to the previous page"
                hitSlop={8}
                onPress={goBack}
                style={({ pressed }) => [
                  styles.backButton,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Ionicons
                  name="arrow-back-outline"
                  size={22}
                  color={colors.primary}
                />
              </Pressable>
            ) : null}
            <View
              style={[styles.pageIcon, { backgroundColor: colors.background }]}
            >
              <Animated.View
                style={{
                  transform: [
                    {
                      scale: entrance.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.72, 1],
                      }),
                    },
                  ],
                }}
              >
                <Ionicons name={pageIcon} size={21} color={colors.primary} />
              </Animated.View>
            </View>
            <AppText variant="title" style={styles.pageTitle}>
              {title}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`How to use ${title}`}
              onPress={() => setIsHelpOpen(true)}
              style={({ pressed }) => [
                styles.helpButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Ionicons
                name="help-circle-outline"
                size={19}
                color={colors.primary}
              />
              <AppText style={{ color: colors.primary, fontWeight: '700' }}>
                How to use
              </AppText>
            </Pressable>
          </View>
          {description ? (
            <AppText style={{ color: colors.muted }}>{description}</AppText>
          ) : null}
        </Animated.View>
        {children}
      </ScrollView>
      <Modal
        animationType="fade"
        onRequestClose={() => setIsHelpOpen(false)}
        transparent
        visible={isHelpOpen}
      >
        <View style={styles.modalBackdrop}>
          <View
            accessibilityViewIsModal
            style={[
              styles.helpCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.helpCardHeading}>
              <View style={styles.helpTitleGroup}>
                <Ionicons
                  name="compass-outline"
                  size={24}
                  color={colors.primary}
                />
                <AppText variant="heading">How to use {title}</AppText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close help"
                hitSlop={8}
                onPress={() => setIsHelpOpen(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color={colors.muted} />
              </Pressable>
            </View>
            <AppText style={{ color: colors.muted }}>{guide.intro}</AppText>
            <ScrollView
              style={styles.guideScroll}
              contentContainerStyle={styles.guideSteps}
              showsVerticalScrollIndicator={false}
            >
              {guide.steps.map((step, index) => (
                <View key={`${index}-${step}`} style={styles.guideStep}>
                  <View
                    style={[
                      styles.stepNumber,
                      { backgroundColor: colors.primary },
                    ]}
                  >
                    <AppText
                      style={{ color: colors.background, fontWeight: '700' }}
                    >
                      {index + 1}
                    </AppText>
                  </View>
                  <AppText style={styles.stepText}>{step}</AppText>
                </View>
              ))}
            </ScrollView>
            <View
              style={[
                styles.tryCard,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            >
              <AppText style={{ color: colors.primary, fontWeight: '700' }}>
                Try this
              </AppText>
              <AppText>{guide.tryThis}</AppText>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

type PageGuide = {
  intro: string;
  steps: string[];
  tryThis: string;
};

function getPageGuide(title: string): PageGuide {
  if (title === 'Today') {
    return {
      intro: 'Track a cigarette and check your day at a glance.',
      steps: [
        'Tap “I smoked” and choose your pack or “From a friend”.',
        'Review the source, then confirm. A personal-pack log removes one cigarette from that pack.',
        'Use the cards to check today’s count and pack balance. Modes shows Coffee and Turbo status.',
      ],
      tryThis:
        'Open “I smoked”, choose a source, and review the confirmation before saving.',
    };
  }
  if (title === 'Packs') {
    return {
      intro:
        'Buy a pack, choose which one you are using, and watch its count go down.',
      steps: [
        'Choose a brand. The selected brand is saved on the pack you buy.',
        'Enter the amount you paid. This is saved for spending statistics; there is no separate wallet.',
        'Each new pack contains 20 cigarettes. Select an active pack to use it on Home.',
      ],
      tryThis:
        'Choose a brand and check that its name appears on the Buy button before purchasing.',
    };
  }
  if (title === 'Statistics') {
    return {
      intro:
        'Compare your cigarette logs and recorded pack spending over time.',
      steps: [
        'Choose Today, This week, This month, or All time.',
        'Spending comes from the amounts recorded when packs were purchased.',
        'Use the chart labels to read the values as well as the bars.',
      ],
      tryThis:
        'Switch between Today and All time and compare the summary numbers.',
    };
  }
  if (title === 'Settings') {
    return {
      intro: 'Open the tools for your account and tracking preferences.',
      steps: [
        'Browse shared brands to find a brand for a friend log or pack purchase.',
        'Open Coffee Mode to start or manage a goal.',
        'Check the Admin access card here. Refresh it after your role is changed; admins can then open Add brand.',
        'Log out when you are finished.',
      ],
      tryThis:
        'Refresh Admin access and confirm the account status shown here.',
    };
  }
  if (title === 'Coffee Mode') {
    return {
      intro: 'Set a personal goal by time or by cigarettes logged.',
      steps: [
        'Choose a time goal or cigarette-count goal and enter a target.',
        'Start the goal. Pause, resume, reset, or stop it from this page.',
        'Notifications depend on your device permissions and may not arrive while the app is closed.',
      ],
      tryThis:
        'For a quick check, start a short time goal, pause it, then resume it.',
    };
  }
  if (title === 'Turbo Mode') {
    return {
      intro: 'Choose your rolling threshold and cooldown for the Turbo signal.',
      steps: [
        'Set a cigarette threshold, rolling window, and cooldown, then save.',
        'The threshold is inclusive: reaching it starts Turbo on that log.',
        'Home shows the rolling count and cooldown. Logging remains available during Turbo.',
      ],
      tryThis:
        'Use a small threshold and short window in a local test account, log up to the threshold, then check the Home status and alert.',
    };
  }
  if (title === 'Shared brands') {
    return {
      intro: 'Find an active shared brand used by the tracker.',
      steps: [
        'Search by brand name or scroll through the list.',
        'Choose a brand when recording a cigarette from a friend, or when buying a pack.',
        'If a brand is missing, ask an administrator to add it to the shared list.',
      ],
      tryThis:
        'Search for a few letters from a brand name, then clear the search.',
    };
  }
  if (title.includes('Admin') && title.includes('Brands')) {
    return {
      intro: 'Manage the shared brand choices available across the app.',
      steps: [
        'Tap Add brand and enter a name. Packs contain 20 cigarettes.',
        'Save changes to make the brand available to users.',
        'Archive a brand to remove it from new choices while preserving history.',
      ],
      tryThis:
        'On a development account, add a sample brand and confirm it appears on Packs.',
    };
  }
  if (title === 'Welcome back') {
    return {
      intro: 'Sign in to open your private tracking data.',
      steps: [
        'Enter your account email and password.',
        'Use Forgot password if you cannot sign in.',
        'After signing in, use the tabs to open Home, Packs, Stats, or Settings.',
      ],
      tryThis: 'Use a development account to explore the signed-in pages.',
    };
  }
  if (title === 'Create your account') {
    return {
      intro: 'Create an account to save your own logs and pack history.',
      steps: [
        'Enter your email address and choose a password.',
        'Submit the form and check your email if confirmation is required.',
        'Return to Log in after confirming your email.',
      ],
      tryThis:
        'Use a development email account so you can confirm the sign-up link.',
    };
  }
  if (title === 'Reset your password' || title === 'Choose a new password') {
    return {
      intro:
        'Use the reset link sent to your account email to choose a new password.',
      steps: [
        'Enter the email address for your account and request a reset link.',
        'Open the email and follow its link back to Smoke Tracker.',
        'Choose a new password and sign in again.',
      ],
      tryThis:
        'For development, use the local email inbox shown in the project README.',
    };
  }
  if (title === 'Check your email') {
    return {
      intro: 'Your account needs email confirmation before you can sign in.',
      steps: [
        'Open the confirmation email for the address shown on screen.',
        'Follow the confirmation link back to Smoke Tracker.',
        'Return to Log in if you need to sign in again.',
      ],
      tryThis:
        'For development, check the local email inbox described in the README.',
    };
  }
  if (
    title === 'Verifying email' ||
    title === 'Email confirmed' ||
    title === 'Link issue'
  ) {
    return {
      intro: 'This page checks the sign-in or email-confirmation link.',
      steps: [
        'Wait for the link check to finish.',
        'If it succeeds, continue to the app.',
        'If the link expired, request a fresh confirmation or password-reset email.',
      ],
      tryThis: 'Use the newest email link; older links may have expired.',
    };
  }
  if (title === 'Password updated') {
    return {
      intro: 'Your new password is saved.',
      steps: [
        'Return to Log in.',
        'Sign in with your email and new password.',
        'If you still cannot sign in, request another reset link.',
      ],
      tryThis: 'Sign in once with your new password to confirm it works.',
    };
  }
  return {
    intro: 'Use this page’s controls to complete the action shown on screen.',
    steps: [
      'Read the page description and any field labels.',
      'Complete the requested information and review it before submitting.',
      'Use the message on screen if you need to retry or correct an entry.',
    ],
    tryThis: 'Try the main action on this page and review the result message.',
  };
}

function getPageIcon(title: string): ComponentProps<typeof Ionicons>['name'] {
  if (title === 'Today') return 'sunny-outline';
  if (title === 'Packs') return 'cube-outline';
  if (title === 'Statistics') return 'stats-chart-outline';
  if (title === 'Settings') return 'settings-outline';
  if (title === 'Coffee Mode') return 'cafe-outline';
  if (title === 'Turbo Mode') return 'flash-outline';
  if (title.includes('Brands')) return 'pricetag-outline';
  if (title.includes('brand')) return 'pricetags-outline';
  if (title.includes('password') || title.includes('Password'))
    return 'key-outline';
  if (title.includes('account') || title.includes('back'))
    return 'person-circle-outline';
  return 'sparkles-outline';
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    gap: spacing.lg,
    padding: spacing.lg,
    width: '100%',
    maxWidth: 760,
  },
  heading: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  headingRow: {
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.sm,
  },
  pageIcon: {
    alignItems: 'center',
    borderRadius: 15,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  pageTitle: {
    flex: 1,
  },
  backButton: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  helpButton: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 42,
    paddingHorizontal: spacing.sm,
  },
  modalBackdrop: {
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.md,
  },
  helpCard: {
    borderRadius: 22,
    borderWidth: 1,
    gap: spacing.md,
    maxHeight: '85%',
    maxWidth: 520,
    padding: spacing.lg,
    width: '100%',
  },
  helpCardHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  helpTitleGroup: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingRight: spacing.sm,
  },
  closeButton: {
    alignItems: 'center',
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  guideSteps: {
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  guideScroll: {
    flexShrink: 1,
  },
  guideStep: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  stepNumber: {
    alignItems: 'center',
    borderRadius: 14,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  stepText: {
    flex: 1,
  },
  tryCard: {
    borderRadius: 14,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.md,
  },
});
