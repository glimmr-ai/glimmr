import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, ChevronLeft, ExternalLink, PlayCircle } from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Card from '@/components/ui/Card';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Chip from '@/components/ui/Chip';
import Button from '@/components/ui/Button';
import ProfileAvatarButton from '@/components/ui/ProfileAvatarButton';
import { ApiError, getHennaDesign, HennaDIYTutorial } from '@/lib/api';
import { colors, featureAccent, radius, spacing } from '@/lib/theme';

export default function HennaTutorialScreen() {
  const { designId } = useLocalSearchParams<{ designId: string }>();
  const [tutorial, setTutorial] = useState<HennaDIYTutorial | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!designId) {
      setError('Missing design id.');
      setLoading(false);
      return;
    }
    load(designId);
  }, [designId]);

  async function load(id: string) {
    setLoading(true);
    setError('');
    try {
      const res = await getHennaDesign(id);
      setTutorial(res.data.diyTutorial ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load tutorial.');
    } finally {
      setLoading(false);
    }
  }

  const accent = featureAccent.henna.primary;

  return (
    <Screen scroll padded={false}>
      <TopBar
        variant="wordmark"
        leftAction={{ icon: ChevronLeft, onPress: () => router.back() }}
        rightAction={<ProfileAvatarButton />}
      />

      <View style={s.header}>
        <Text variant="label" color="amethyst">DIY tutorial</Text>
        <Heading level={1}>How to apply this design</Heading>
      </View>

      {loading && (
        <View style={s.center}>
          <ActivityIndicator size="large" color={accent} />
        </View>
      )}

      {!loading && error ? (
        <View style={s.errorBox}>
          <Text variant="body" color="textSecondary" align="center">{error}</Text>
          {designId ? <Button label="Retry" variant="secondary" onPress={() => load(designId)} /> : null}
        </View>
      ) : null}

      {!loading && !error && !tutorial && (
        <View style={s.errorBox}>
          <Text variant="body" color="textSecondary" align="center">No tutorial available for this design.</Text>
        </View>
      )}

      {!loading && tutorial && (
        <View style={s.cardList}>
          <Card variant="elevated" padded>
            <View style={s.summaryRow}>
              {tutorial.skillLevel ? (
                <Chip label={tutorial.skillLevel} selected={false} onPress={() => {}} feature="henna" size="small" />
              ) : null}
              {tutorial.estimatedTime ? (
                <Text variant="caption" color="softUmber">⏱ {tutorial.estimatedTime}</Text>
              ) : null}
            </View>
          </Card>

          {tutorial.safetyWarning ? (
            <Card variant="default" padded>
              <View style={s.warningRow}>
                <AlertTriangle size={18} color={colors.dangerMuted} />
                <Text variant="bodySmall" color="textSecondary">
                  {tutorial.safetyWarning}
                </Text>
              </View>
            </Card>
          ) : null}

          {tutorial.materialsNeeded && tutorial.materialsNeeded.length > 0 && (
            <Card variant="default" padded>
              <Heading level={3}>Materials</Heading>
              <View style={s.bulletList}>
                {tutorial.materialsNeeded.map((m, i) => (
                  <View key={i} style={s.bulletRow}>
                    <View style={[s.bulletDot, { backgroundColor: accent }]} />
                    <Text variant="body" color="textSecondary">{m}</Text>
                  </View>
                ))}
              </View>
            </Card>
          )}

          {tutorial.steps && tutorial.steps.length > 0 && (
            <Card variant="default" padded>
              <Heading level={3}>Steps</Heading>
              <View style={s.stepList}>
                {tutorial.steps.map((step, i) => (
                  <View key={i} style={s.step}>
                    <View style={s.stepHeader}>
                      <View style={[s.stepNumber, { backgroundColor: accent }]}>
                        <Text variant="bodySmallMedium" color="textInverse">{step.stepNumber ?? i + 1}</Text>
                      </View>
                      <Text variant="bodyMedium">{step.title}</Text>
                    </View>
                    {step.imageUrl ? (
                      <Image source={{ uri: step.imageUrl }} style={s.stepImage} resizeMode="cover" />
                    ) : null}
                    <Text variant="body" color="textSecondary">{step.description}</Text>
                    {step.tips && step.tips.length > 0 && (
                      <View style={s.tipsBlock}>
                        {step.tips.map((tip, j) => (
                          <Text key={j} variant="caption" color="softUmber">💡 {tip}</Text>
                        ))}
                      </View>
                    )}
                  </View>
                ))}
              </View>
            </Card>
          )}

          {tutorial.commonMistakes && tutorial.commonMistakes.length > 0 && (
            <Card variant="default" padded>
              <Heading level={3}>Common mistakes</Heading>
              <View style={s.bulletList}>
                {tutorial.commonMistakes.map((m, i) => (
                  <View key={i} style={s.mistakeRow}>
                    <Text variant="bodyMedium">⚠ {m.issue}</Text>
                    <Text variant="bodySmall" color="textSecondary">→ {m.solution}</Text>
                  </View>
                ))}
              </View>
            </Card>
          )}

          {tutorial.tips && tutorial.tips.length > 0 && (
            <Card variant="default" padded>
              <Heading level={3}>Pro tips</Heading>
              <View style={s.bulletList}>
                {tutorial.tips.map((tip, i) => (
                  <View key={i} style={s.bulletRow}>
                    <View style={[s.bulletDot, { backgroundColor: accent }]} />
                    <Text variant="body" color="textSecondary">{tip}</Text>
                  </View>
                ))}
              </View>
            </Card>
          )}

          {tutorial.tutorialVideos && tutorial.tutorialVideos.length > 0 && (
            <Card variant="default" padded>
              <Heading level={3}>Video tutorials</Heading>
              <View style={s.videoList}>
                {tutorial.tutorialVideos.map((video, i) => (
                  <Pressable
                    key={i}
                    onPress={() => Linking.openURL(video.url)}
                    style={({ pressed }) => [s.videoRow, pressed && { opacity: 0.85 }]}
                  >
                    <PlayCircle size={28} color={accent} />
                    <View style={s.videoMeta}>
                      <Text variant="bodyMedium" numberOfLines={2}>{video.title}</Text>
                      <Text variant="caption" color="textMuted">
                        {[video.channel, video.duration].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                    <ExternalLink size={16} color={colors.textMuted} />
                  </Pressable>
                ))}
              </View>
            </Card>
          )}
        </View>
      )}

      <View style={s.bottomPad} />
    </Screen>
  );
}

const s = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.xs,
  },
  center: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  errorBox: {
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  cardList: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flexWrap: 'wrap',
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  bulletList: {
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
    marginTop: 9,
  },
  stepList: {
    gap: spacing.lg,
    marginTop: spacing.sm,
  },
  step: {
    gap: spacing.sm,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepImage: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: radius.md,
    backgroundColor: colors.warmBeige,
  },
  tipsBlock: {
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  mistakeRow: {
    paddingVertical: spacing.xs,
    gap: spacing.xs,
  },
  videoList: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  videoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  videoMeta: {
    flex: 1,
    gap: spacing.xs,
  },
  bottomPad: { height: spacing.xl },
});
