import { useSearchParams } from 'react-router-dom';
import LabFrame from '../components/LabFrame';
import { Tabs } from '../components/ui';
import FunctionLab from './math/FunctionLab';
import CompositeLab from './math/CompositeLab';
import DerivativeLab from './math/DerivativeLab';
import LimitsLab from './math/LimitsLab';
import SequencesLab from './math/SequencesLab';
import RecursionLab from './math/RecursionLab';
import ChaosLab from './math/ChaosLab';

const TABS = [
  { id: 'function', label: '函数' },
  { id: 'composite', label: '复合' },
  { id: 'derivative', label: '连续求导' },
  { id: 'limit', label: '极限' },
  { id: 'sequence', label: '数列' },
  { id: 'recursion', label: '递归与迭代' },
  { id: 'chaos', label: 'Logistic 混沌' },
];

export default function MathLab() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const tab = TABS.some((t) => t.id === requested) ? (requested as string) : 'function';
  const setTab = (id: string) => {
    const next = new URLSearchParams(searchParams);
    if (id === 'function') next.delete('tab');
    else next.set('tab', id);
    setSearchParams(next, { replace: true });
  };
  return (
    <LabFrame lab="math" subnav={<Tabs tabs={TABS} active={tab} onChange={setTab} ariaLabel="数学实验室实验" className="lab-tabs" />}>
      {tab === 'function' && <FunctionLab />}
      {tab === 'composite' && <CompositeLab />}
      {tab === 'derivative' && <DerivativeLab />}
      {tab === 'limit' && <LimitsLab />}
      {tab === 'sequence' && <SequencesLab />}
      {tab === 'recursion' && <RecursionLab />}
      {tab === 'chaos' && <ChaosLab />}
    </LabFrame>
  );
}
