import { useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { Image, Platform, Text, View } from 'react-native';
import { Button, Notice, c, ui } from '@/src/components/ui';
import { supabase } from '@/src/lib/supabase';
import { layout } from './shared';

const base64Alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeImage(value: string): Uint8Array<ArrayBuffer> {
  const input = value.replace(/=+$/, '');
  const bytes = new Uint8Array(Math.floor(input.length * 3 / 4));
  let bits = 0;
  let available = 0;
  let offset = 0;
  for (const character of input) {
    bits = (bits << 6) | base64Alphabet.indexOf(character);
    available += 6;
    if (available >= 8) {
      available -= 8;
      bytes[offset++] = (bits >> available) & 0xff;
    }
  }
  return bytes;
}

async function webJpeg(asset: ImagePicker.ImagePickerAsset, maxSize: number) {
  const image = new window.Image();
  image.src = asset.uri;
  await image.decode();
  const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('IMAGE_UNREADABLE');
  context.fillStyle = c.surface;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(result => result ? resolve(result) : reject(new Error('IMAGE_UNREADABLE')), 'image/jpeg', 0.82);
  });
  return new Uint8Array(await blob.arrayBuffer());
}

export async function prepareUpload(asset: ImagePicker.ImagePickerAsset, logo: boolean) {
  const bytes = Platform.OS === 'web'
    ? await webJpeg(asset, logo ? 768 : 1800)
    : decodeImage(asset.base64 ?? '');
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { body: bytes.buffer, contentType: 'image/jpeg', extension: 'jpg' };
  }
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { body: bytes.buffer, contentType: 'image/png', extension: 'png' };
  }
  throw new Error('IMAGE_UNSUPPORTED');
}

export function PhotoField({ businessId, unitId, url, onSaved }: {
  businessId: string; unitId?: string; url?: string | null; onSaved: () => Promise<void>;
}) {
  const [step, setStep] = useState('');
  const [error, setError] = useState('');
  const [savedUrl, setSavedUrl] = useState<string>();
  const [pendingUrl, setPendingUrl] = useState<string>();
  const [previewFailed, setPreviewFailed] = useState(false);
  const lock = useRef(false);

  async function persist(publicUrl: string) {
    setStep('Salvando a imagem…');
    const query = unitId
      ? supabase.from('units').update({ photo_url: publicUrl }).eq('id', unitId).eq('business_id', businessId)
      : supabase.from('businesses').update({ logo_url: publicUrl }).eq('id', businessId);
    const result = await query.select('id').single();
    if (result.error) throw new Error('IMAGE_SAVE_FAILED');
    setPendingUrl(undefined);
    setPreviewFailed(false);
    setSavedUrl(publicUrl);
    await onSaved();
  }

  async function change() {
    if (lock.current) return;
    lock.current = true;
    setError('');
    try {
      if (pendingUrl) {
        await persist(pendingUrl);
        return;
      }
      setStep('Abrindo galeria…');
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: Platform.OS !== 'web',
        aspect: unitId ? [4, 5] : [1, 1],
        quality: 0.82,
        base64: Platform.OS !== 'web',
      });
      if (result.canceled) return;
      setStep('Preparando a imagem…');
      const { body, contentType, extension } = await prepareUpload(result.assets[0], !unitId);
      setStep('Enviando a imagem…');
      const name = unitId ? 'unidades/' + unitId : 'logo';
      const path = businessId + '/' + name + '-' + Date.now() + '.' + extension;
      const bucket = supabase.storage.from('midia');
      const { error: uploadError } = await bucket.upload(path, body, { contentType });
      if (uploadError) throw new Error('IMAGE_UPLOAD_FAILED');
      const { data } = bucket.getPublicUrl(path);
      setPendingUrl(data.publicUrl);
      await persist(data.publicUrl);
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      const details: Record<string, string> = {
        IMAGE_UNSUPPORTED: 'Escolha uma imagem no formato JPG ou PNG.',
        IMAGE_UPLOAD_FAILED: 'Não foi possível enviar a imagem. Confira a conexão e tente novamente.',
        IMAGE_SAVE_FAILED: 'A imagem foi enviada, mas faltou salvar no cadastro. Toque em Tentar salvar novamente.',
      };
      setError(details[code] ?? 'Não foi possível abrir ou preparar a imagem. Escolha outra foto na galeria.');
    } finally {
      lock.current = false;
      setStep('');
    }
  }

  const preview = savedUrl ?? url;
  return <View style={layout.group}>
    <Text style={ui.heading}>{unitId ? 'Foto do topo da unidade' : 'Logo do negócio'}</Text>
    {preview && !previewFailed
      ? <Image source={{ uri: preview }} accessibilityLabel={unitId ? 'Foto atual do topo desta unidade' : 'Logo atual do negócio'}
          onError={() => setPreviewFailed(true)} resizeMode={unitId ? 'cover' : 'contain'}
          style={{ width: unitId ? '100%' : 96, height: unitId ? 220 : 96, borderRadius: 14, backgroundColor: c.surface }} />
      : <Text style={ui.detail}>{preview ? 'Não foi possível carregar a imagem atual.' : 'Nenhuma imagem cadastrada.'}</Text>}
    <Button label={pendingUrl ? 'Tentar salvar novamente' : unitId ? 'Trocar foto' : 'Trocar logo'} disabled={!!step} onPress={() => void change()} secondary />
    {!!step && <Text accessibilityLiveRegion="polite" style={ui.detail}>{step}</Text>}
    {!!error && <Notice text={error} />}
    {!!savedUrl && !step && !error && <Text accessibilityLiveRegion="polite" style={ui.detail}>Imagem atualizada.</Text>}
  </View>;
}

