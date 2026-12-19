import { StyleSheet, Text, View } from 'react-native';

import { Brand, Fonts } from '@/constants/theme';

type Props = {
  size?: number;
};

/**
 * Gift Memory logosu: şampanya halkalı, kurdeleli hediye kutusu simgesi
 * ve serif yazı karakterli kelime markası.
 */
export function GiftMemoryLogo({ size = 112 }: Props) {
  const box = size * 0.42;
  const lid = box * 1.12;

  return (
    <View style={styles.wrapper} accessibilityRole="image" accessibilityLabel="Gift Memory">
      <View
        style={[
          styles.ring,
          { width: size, height: size, borderRadius: size / 2 },
        ]}>
        <View
          style={[
            styles.innerRing,
            { width: size - 14, height: size - 14, borderRadius: (size - 14) / 2 },
          ]}>
          {/* Kurdele fiyonku */}
          <View style={[styles.bowRow, { marginBottom: -1 }]}>
            <View style={[styles.bowLoop, styles.bowLeft, { width: box * 0.32, height: box * 0.24 }]} />
            <View style={[styles.bowLoop, styles.bowRight, { width: box * 0.32, height: box * 0.24 }]} />
          </View>
          {/* Kapak */}
          <View style={[styles.lid, { width: lid, height: box * 0.24 }]}>
            <View style={[styles.ribbonV, { height: '100%' }]} />
          </View>
          {/* Kutu */}
          <View style={[styles.box, { width: box, height: box * 0.72 }]}>
            <View style={[styles.ribbonV, { height: '100%' }]} />
          </View>
        </View>
      </View>

      <View style={styles.wordmark}>
        <Text style={styles.title}>Gift Memory</Text>
        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <View style={styles.dividerDot} />
          <View style={styles.dividerLine} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: 22,
  },
  ring: {
    borderWidth: 1,
    borderColor: Brand.champagne,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.ivory,
    shadowColor: Brand.champagneDeep,
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  innerRing: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Brand.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bowRow: {
    flexDirection: 'row',
    gap: 2,
  },
  bowLoop: {
    borderWidth: 1.5,
    borderColor: Brand.champagneDeep,
  },
  bowLeft: {
    borderTopLeftRadius: 20,
    borderBottomLeftRadius: 20,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  bowRight: {
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
  },
  lid: {
    borderWidth: 1.5,
    borderColor: Brand.champagneDeep,
    borderRadius: 2,
    alignItems: 'center',
    backgroundColor: Brand.cream,
  },
  box: {
    borderWidth: 1.5,
    borderTopWidth: 0,
    borderColor: Brand.champagneDeep,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    alignItems: 'center',
  },
  ribbonV: {
    width: 1.5,
    backgroundColor: Brand.champagneDeep,
  },
  wordmark: {
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontFamily: Fonts?.serif,
    fontSize: 36,
    letterSpacing: 1.5,
    color: Brand.ink,
    fontWeight: '400',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dividerLine: {
    width: 28,
    height: StyleSheet.hairlineWidth,
    backgroundColor: Brand.champagneDeep,
  },
  dividerDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    transform: [{ rotate: '45deg' }],
    backgroundColor: Brand.champagneDeep,
  },
});
