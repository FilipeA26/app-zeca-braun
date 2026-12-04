import { useState } from 'react';
import { View } from 'react-native';
import { Cadastros } from './Cadastros';
import { Clientes, Marketing } from './Clientes';
import { Relatorios } from './Relatorios';
import { Menu, styles } from './shared';

const sections = ['Relatórios', 'Cadastros', 'Clientes', 'Marketing'] as const;

export function Gestao({ id }: { id: string }) {
  const [section, setSection] = useState<(typeof sections)[number]>('Relatórios');

  return <View style={styles.section}>
    <Menu items={sections} value={section} change={setSection} compact />
    {section === 'Relatórios' && <Relatorios id={id} />}
    {section === 'Cadastros' && <Cadastros id={id} />}
    {section === 'Clientes' && <Clientes id={id} />}
    {section === 'Marketing' && <Marketing id={id} />}
  </View>;
}
