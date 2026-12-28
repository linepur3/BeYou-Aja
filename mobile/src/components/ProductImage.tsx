import { useState } from 'react';
import { Image, Text, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';
import { styles } from '../theme/styles';

type Props = {
  category: string;
  uri?: string | null;
  containerStyle?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
};

export default function ProductImage({ category, uri, containerStyle, imageStyle }: Props) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showImage = !!uri && uri !== failedUri;

  return (
    <View style={[styles.productThumb, containerStyle]}>
      {showImage ? (
        <Image
          source={{ uri }}
          resizeMode="contain"
          style={[styles.productImage, imageStyle]}
          onError={() => setFailedUri(uri)}
          accessibilityLabel={`Gambar ${category}`}
        />
      ) : (
        <Text style={styles.thumbText}>{category.slice(0, 1)}</Text>
      )}
    </View>
  );
}
