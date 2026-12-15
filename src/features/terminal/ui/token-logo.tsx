import { useState } from 'react'
import { Image, Text, View } from 'react-native'

export function TokenLogo({ size, symbol, uri }: { size: number; symbol: string; uri: string | null | undefined }) {
  const [failedUri, setFailedUri] = useState<string | null>(null)
  const imageUri = uri?.startsWith('https://') ? uri : null

  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: '#1A2940',
        borderColor: '#24344D',
        borderRadius: size / 2,
        borderWidth: 1,
        height: size,
        justifyContent: 'center',
        overflow: 'hidden',
        width: size,
      }}
    >
      <Text style={{ color: '#AFC4E4', fontSize: size * 0.3, fontWeight: '800' }}>
        {symbol.slice(0, 3).toUpperCase() || 'TKN'}
      </Text>
      {imageUri && failedUri !== imageUri ? (
        <Image
          accessibilityLabel={`${symbol} token logo`}
          onError={() => setFailedUri(imageUri)}
          source={{ uri: imageUri }}
          style={{ height: size, position: 'absolute', width: size }}
        />
      ) : null}
    </View>
  )
}
