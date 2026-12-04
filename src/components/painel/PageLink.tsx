import { useState } from 'react';
import { Clipboard, Platform, Share, Text, View } from 'react-native';
import { Copy, Share2 } from 'lucide-react-native';
import { Button, Notice, c, ui } from '@/src/components/ui';
import { layout } from './shared';

export function PageLink({ slug, name }: { slug: string; name: string }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const path = 'negocio/' + encodeURIComponent(slug);
  const url = Platform.OS === 'web' ? window.location.origin + '/' + path : 'barbershop://' + path;

  async function copy() {
    setError('');
    setMessage('');
    try {
      if (Platform.OS === 'web') await navigator.clipboard.writeText(url);
      else Clipboard.setString(url);
      setMessage('Link copiado.');
    } catch {
      setError('Não foi possível copiar automaticamente. Selecione o endereço acima para copiar.');
    }
  }

  async function share() {
    setError('');
    setMessage('');
    const message = name + ' — ' + url;
    try {
      if (Platform.OS !== 'web') await Share.share({ message });
      else if (navigator.share) await navigator.share({ title: name, url });
      else await copy();
    } catch (cause) {
      if (cause instanceof Error && cause.name === 'AbortError') return;
      setError('Não foi possível compartilhar o link.');
    }
  }

  return <View style={layout.group}>
    <Text style={ui.heading}>Link da sua página</Text>
    <Text selectable style={ui.text}>{url}</Text>
    <Button label="Copiar link" secondary icon={<Copy color={c.violet} size={18} />} onPress={() => void copy()} />
    <Button label="Compartilhar página" secondary icon={<Share2 color={c.violet} size={18} />} onPress={() => void share()} />
    {!!message && <Text accessibilityLiveRegion="polite" style={ui.detail}>{message}</Text>}
    {!!error && <Notice text={error} />}
  </View>;
}
