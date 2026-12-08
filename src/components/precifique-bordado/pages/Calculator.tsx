import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth, handleFirestoreError } from '@/components/precifique-bordado/components/FirebaseProvider';
import { db, localQuotesKey } from '@/components/precifique-bordado/lib/firebase';
import { collection, addDoc, doc, getDoc, updateDoc } from 'firebase/firestore';
import { Button } from '@/components/precifique-bordado/components/ui/button';
import { Input } from '@/components/precifique-bordado/components/ui/input';
import { Label } from '@/components/precifique-bordado/components/ui/label';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/precifique-bordado/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/precifique-bordado/components/ui/tabs';
import { Plus, Trash2, ArrowLeft, Save, Download, Share2, Calculator as CalcIcon, Wrench, Layers, Clock, TrendingUp, DollarSign, Percent, Shield, Scissors, HelpCircle, Check, Info, Package, Sparkles, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import { MaterialItem, Quote, OperationType } from '@/components/precifique-bordado/types';
import { motion, AnimatePresence } from 'motion/react';
import { jsPDF } from 'jspdf';
import { generateTutorialPDF } from '@/components/precifique-bordado/lib/manualPdf';
import ManualModal from '@/components/precifique-bordado/components/ManualModal';

export default function Calculator() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const editId = searchParams.get('edit');
  const [showManualModal, setShowManualModal] = useState(false);

  const [projectName, setProjectName] = useState('');
  const [clientName, setClientName] = useState('');
  const [points, setPoints] = useState<number | ''>('');
  const [valuePerThousand, setValuePerThousand] = useState<number | ''>(2.00);
  const [timeMin, setTimeMin] = useState<number | ''>('');
  const [energyCost, setEnergyCost] = useState<number | ''>(18.75);
  const [laborCostPerHour, setLaborCostPerHour] = useState<number | ''>(25.00);
  const [profitPercent, setProfitPercent] = useState(20);

  // 1. Quantidade de peças iguais
  const [quantity, setQuantity] = useState<number>(1);

  // 6. Fornecimento da peça base (Artesã ou Cliente)
  const [pieceProvidedBy, setPieceProvidedBy] = useState<'artisan' | 'client'>('artisan');

  // 4. Tempo de preparação e acabamento (separado do tempo de máquina)
  const [prepFinishTimeMin, setPrepFinishTimeMin] = useState<number | ''>(10);

  // 5. Custo de criação ou compra da matriz (com rateio)
  const [matrixCost, setMatrixCost] = useState<number | ''>('');
  const [matrixSplit, setMatrixSplit] = useState<boolean>(true);

  // 2. Depreciação da máquina
  const [depreciationCostPerHour, setDepreciationCostPerHour] = useState<number | ''>(1.50);
  const [showDepreciationHelper, setShowDepreciationHelper] = useState(false);
  const [machinePurchaseValue, setMachinePurchaseValue] = useState<number | ''>(6000);
  const [machineResidualValue, setMachineResidualValue] = useState<number | ''>(1500);
  const [machineLifespanYears, setMachineLifespanYears] = useState<number | ''>(5);
  const [machineUsageHoursMonth, setMachineUsageHoursMonth] = useState<number | ''>(50);

  // 3. Consumo estimado de linha e bobina (auto ou manual)
  const [threadCalculationMode, setThreadCalculationMode] = useState<'auto' | 'manual'>('auto');
  const [threadRatePerThousand, setThreadRatePerThousand] = useState<number | ''>(0.08);
  const [manualThreadCost, setManualThreadCost] = useState<number | ''>('');

  // 7. Taxas de pagamento e outras despesas de venda
  const [paymentFeePercent, setPaymentFeePercent] = useState<number | ''>('');
  const [otherSalesExpenses, setOtherSalesExpenses] = useState<number | ''>('');

  // Diferenciação de Estratégia de Preço: Markup (acréscimo sobre custo) x Margem Real sobre a venda
  const [pricingStrategy, setPricingStrategy] = useState<'markup' | 'margin'>('markup');

  // Machine maintenance reserve state (Fundo para conserto e revisão da máquina)
  const [maintenanceCostPerHour, setMaintenanceCostPerHour] = useState<number | ''>(3);
  const [showMaintenanceHelper, setShowMaintenanceHelper] = useState(false);
  const [maintenanceAnnualEstimate, setMaintenanceAnnualEstimate] = useState<number | ''>(360);
  const [maintenanceHoursMonth, setMaintenanceHoursMonth] = useState<number | ''>(10);

  // Helper states
  const [showEnergyHelper, setShowEnergyHelper] = useState(false);
  const [showValueHelper, setShowValueHelper] = useState(false);
  const [showLaborHelper, setShowLaborHelper] = useState(false);
  
  // Value Per Thousand Helper
  const [targetIncome, setTargetIncome] = useState<number | ''>(1500);
  const [workHoursMonth, setWorkHoursMonth] = useState<number | ''>(88);
  const [machineSPM, setMachineSPM] = useState<number | ''>(600); // Stitches Per Minute

  const [laborTargetIncome, setLaborTargetIncome] = useState<number | ''>(1500);
  const [laborHoursMonth, setLaborHoursMonth] = useState<number | ''>(88);

  const [totalBill, setTotalBill] = useState<number | ''>(450);
  const [hoursPerDay, setHoursPerDay] = useState<number | ''>(1);
  const [daysPerMonth, setDaysPerMonth] = useState<number | ''>(24);

  // Interlining helper
  const [hoopHeight, setHoopHeight] = useState(20);
  const [hoopWidth, setHoopWidth] = useState(20);
  const [interliningPricePerMeter, setInterliningPricePerMeter] = useState(15);
  const [interliningRollWidth, setInterliningRollWidth] = useState(100);

  // Fabric cut helper
  const [fabricCutHeight, setFabricCutHeight] = useState(20);
  const [fabricCutWidth, setFabricCutWidth] = useState(20);
  const [fabricPricePerMeter, setFabricPricePerMeter] = useState(25);
  const [fabricRollWidth, setFabricRollWidth] = useState(140);
  const [fabricNameInput, setFabricNameInput] = useState('Tricoline');

  const [fabrics, setFabrics] = useState<MaterialItem[]>([]);
  const [interlinings, setInterlinings] = useState<MaterialItem[]>([]);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [supplies, setSupplies] = useState<number[]>([]);
  const [productImage, setProductImage] = useState<string>('');
  const [clientLogo, setClientLogo] = useState<string>('');

  const [results, setResults] = useState<{ 
    totalCost: number; 
    profit: number; 
    finalPrice: number;
    quantity: number;
    unitCost: number;
    unitPrice: number;
    unitProfit: number;
    custoBordado?: number;
    custoEnergia?: number;
    custoLabor?: number;
    custoLinha?: number;
    custoManutencao?: number;
    custoDepreciacao?: number;
    custoMatrizUnitario?: number;
    custoMatrizTotal?: number;
    custoTecidos?: number;
    custoEntretelas?: number;
    custoOutros?: number;
    taxaPagamentoValor?: number;
    outrasDespesasValor?: number;
    tempoTotalMin?: number;
    tempoPrepMin?: number;
    tempoMaquinaMin?: number;
    pieceProvidedBy?: 'artisan' | 'client';
    pricingStrategy?: 'markup' | 'margin';
  } | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [saving, setSaving] = useState(false);

  const ATELIER_STORAGE_KEY = 'diane_precifique_atelier_settings';

  const saveAtelierDefaults = (overrides?: Record<string, any>) => {
    try {
      const current = {
        laborCostPerHour: overrides?.laborCostPerHour ?? laborCostPerHour,
        laborTargetIncome: overrides?.laborTargetIncome ?? laborTargetIncome,
        laborHoursMonth: overrides?.laborHoursMonth ?? laborHoursMonth,
        energyCost: overrides?.energyCost ?? energyCost,
        totalBill: overrides?.totalBill ?? totalBill,
        hoursPerDay: overrides?.hoursPerDay ?? hoursPerDay,
        daysPerMonth: overrides?.daysPerMonth ?? daysPerMonth,
        valuePerThousand: overrides?.valuePerThousand ?? valuePerThousand,
        targetIncome: overrides?.targetIncome ?? targetIncome,
        workHoursMonth: overrides?.workHoursMonth ?? workHoursMonth,
        machineSPM: overrides?.machineSPM ?? machineSPM,
        maintenanceCostPerHour: overrides?.maintenanceCostPerHour ?? maintenanceCostPerHour,
        maintenanceAnnualEstimate: overrides?.maintenanceAnnualEstimate ?? maintenanceAnnualEstimate,
        maintenanceHoursMonth: overrides?.maintenanceHoursMonth ?? maintenanceHoursMonth,
        depreciationCostPerHour: overrides?.depreciationCostPerHour ?? depreciationCostPerHour,
        machinePurchaseValue: overrides?.machinePurchaseValue ?? machinePurchaseValue,
        machineResidualValue: overrides?.machineResidualValue ?? machineResidualValue,
        machineLifespanYears: overrides?.machineLifespanYears ?? machineLifespanYears,
        machineUsageHoursMonth: overrides?.machineUsageHoursMonth ?? machineUsageHoursMonth,
        threadRatePerThousand: overrides?.threadRatePerThousand ?? threadRatePerThousand,
        threadCalculationMode: overrides?.threadCalculationMode ?? threadCalculationMode,
        prepFinishTimeMin: overrides?.prepFinishTimeMin ?? prepFinishTimeMin,
        profitPercent: overrides?.profitPercent ?? profitPercent,
        pricingStrategy: overrides?.pricingStrategy ?? pricingStrategy,
        paymentFeePercent: overrides?.paymentFeePercent ?? paymentFeePercent,
        otherSalesExpenses: overrides?.otherSalesExpenses ?? otherSalesExpenses,
      };
      localStorage.setItem(ATELIER_STORAGE_KEY, JSON.stringify(current));
    } catch (err) {
      console.error('Error saving atelier settings', err);
    }
  };

  const handleManualSaveAtelierProfile = () => {
    saveAtelierDefaults();
    toast.success('Valores do ateliê (salário, energia, máquina) salvos! Próximos orçamentos já virão preenchidos.');
  };

  useEffect(() => {
    if (editId) {
      const fetchQuote = async () => {
        try {
          const docRef = doc(db, 'quotes', editId);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const data = docSnap.data() as Quote;
            setProjectName(data.projectName || '');
            setClientName(data.clientName || '');
            setPoints(data.points || '');
            setValuePerThousand(data.valuePerThousandPoints ?? 2.0);
            setTimeMin(data.timeMinutes || '');
            setEnergyCost(data.energyCostPerHour ?? 18.75);
            setLaborCostPerHour(data.laborCostPerHour ?? 25);
            setMaintenanceCostPerHour(data.maintenanceCostPerHour ?? 3);
            setProfitPercent(data.profitPercentage ?? 20);
            setFabrics(data.fabrics || []);
            setInterlinings(data.interlinings || []);
            setMaterials(data.materials || []);
            setSupplies(data.supplies || []);
            setProductImage(data.productImage || '');
            setClientLogo(data.clientLogo || '');
            
            // Novos campos
            setQuantity(data.quantity || 1);
            setPieceProvidedBy(data.pieceProvidedBy || 'artisan');
            setPrepFinishTimeMin(data.prepFinishTimeMin ?? 10);
            setDepreciationCostPerHour(data.depreciationCostPerHour ?? 1.5);
            setThreadCalculationMode(data.threadCalculationMode || 'auto');
            setThreadRatePerThousand(data.threadRatePerThousand ?? 0.08);
            setManualThreadCost(data.manualThreadCost ?? '');
            setMatrixCost(data.matrixCost && data.matrixCost > 0 ? data.matrixCost : '');
            setMatrixSplit(data.matrixSplit ?? true);
            setPaymentFeePercent(data.paymentFeePercent && data.paymentFeePercent > 0 ? data.paymentFeePercent : '');
            setOtherSalesExpenses(data.otherSalesExpenses && data.otherSalesExpenses > 0 ? data.otherSalesExpenses : '');
            setPricingStrategy(data.pricingStrategy || 'markup');
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `quotes/${editId}`);
        }
      };
      fetchQuote();
    } else {
      // Carrega os custos fixos salvos do ateliê para não precisar redigitar salário, luz, etc.!
      try {
        const saved = localStorage.getItem(ATELIER_STORAGE_KEY);
        if (saved) {
          const data = JSON.parse(saved);
          if (data.laborCostPerHour !== undefined && data.laborCostPerHour !== '') setLaborCostPerHour(data.laborCostPerHour);
          if (data.laborTargetIncome !== undefined && data.laborTargetIncome !== '') setLaborTargetIncome(data.laborTargetIncome);
          if (data.laborHoursMonth !== undefined && data.laborHoursMonth !== '') setLaborHoursMonth(data.laborHoursMonth);
          if (data.energyCost !== undefined && data.energyCost !== '') setEnergyCost(data.energyCost);
          if (data.totalBill !== undefined && data.totalBill !== '') setTotalBill(data.totalBill);
          if (data.hoursPerDay !== undefined && data.hoursPerDay !== '') setHoursPerDay(data.hoursPerDay);
          if (data.daysPerMonth !== undefined && data.daysPerMonth !== '') setDaysPerMonth(data.daysPerMonth);
          if (data.valuePerThousand !== undefined && data.valuePerThousand !== '') setValuePerThousand(data.valuePerThousand);
          if (data.targetIncome !== undefined && data.targetIncome !== '') setTargetIncome(data.targetIncome);
          if (data.workHoursMonth !== undefined && data.workHoursMonth !== '') setWorkHoursMonth(data.workHoursMonth);
          if (data.machineSPM !== undefined && data.machineSPM !== '') setMachineSPM(data.machineSPM);
          if (data.maintenanceCostPerHour !== undefined && data.maintenanceCostPerHour !== '') setMaintenanceCostPerHour(data.maintenanceCostPerHour);
          if (data.maintenanceAnnualEstimate !== undefined && data.maintenanceAnnualEstimate !== '') setMaintenanceAnnualEstimate(data.maintenanceAnnualEstimate);
          if (data.maintenanceHoursMonth !== undefined && data.maintenanceHoursMonth !== '') setMaintenanceHoursMonth(data.maintenanceHoursMonth);
          if (data.depreciationCostPerHour !== undefined && data.depreciationCostPerHour !== '') setDepreciationCostPerHour(data.depreciationCostPerHour);
          if (data.machinePurchaseValue !== undefined && data.machinePurchaseValue !== '') setMachinePurchaseValue(data.machinePurchaseValue);
          if (data.machineResidualValue !== undefined && data.machineResidualValue !== '') setMachineResidualValue(data.machineResidualValue);
          if (data.machineLifespanYears !== undefined && data.machineLifespanYears !== '') setMachineLifespanYears(data.machineLifespanYears);
          if (data.machineUsageHoursMonth !== undefined && data.machineUsageHoursMonth !== '') setMachineUsageHoursMonth(data.machineUsageHoursMonth);
          if (data.threadRatePerThousand !== undefined && data.threadRatePerThousand !== '') setThreadRatePerThousand(data.threadRatePerThousand);
          if (data.threadCalculationMode !== undefined) setThreadCalculationMode(data.threadCalculationMode);
          if (data.prepFinishTimeMin !== undefined && data.prepFinishTimeMin !== '') setPrepFinishTimeMin(data.prepFinishTimeMin);
          if (data.profitPercent !== undefined && data.profitPercent !== '') setProfitPercent(data.profitPercent);
          if (data.pricingStrategy !== undefined) setPricingStrategy(data.pricingStrategy);
        }
      } catch (e) {
        console.error('Error loading atelier settings', e);
      }
    }
  }, [editId]);

  const addMaterial = (type: 'fabric' | 'interlining' | 'material') => {
    const newItem = { id: Math.random().toString(36).substr(2, 9), name: '', cost: 0, quantity: 1 };
    if (type === 'fabric') setFabrics([...fabrics, newItem]);
    if (type === 'interlining') setInterlinings([...interlinings, newItem]);
    if (type === 'material') setMaterials([...materials, newItem]);
  };

  const updateMaterial = (type: 'fabric' | 'interlining' | 'material', id: string, field: keyof MaterialItem, value: any) => {
    const setter = type === 'fabric' ? setFabrics : type === 'interlining' ? setInterlinings : setMaterials;
    const list = type === 'fabric' ? fabrics : type === 'interlining' ? interlinings : materials;
    setter(list.map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  const removeMaterial = (type: 'fabric' | 'interlining' | 'material', id: string) => {
    const setter = type === 'fabric' ? setFabrics : type === 'interlining' ? setInterlinings : setMaterials;
    const list = type === 'fabric' ? fabrics : type === 'interlining' ? interlinings : materials;
    setter(list.filter(item => item.id !== id));
  };

  const addSupply = () => setSupplies([...supplies, 0]);
  const updateSupply = (index: number, value: number) => {
    const newSupplies = [...supplies];
    newSupplies[index] = value;
    setSupplies(newSupplies);
  };
  const removeSupply = (index: number) => setSupplies(supplies.filter((_, i) => i !== index));

  const calculateValuePerThousand = () => {
    const totalMinutesMonth = Number(workHoursMonth) * 60;
    if (totalMinutesMonth === 0 || Number(machineSPM) === 0) return;
    
    // Valor que cada minuto do seu trabalho custa
    const costPerMinute = Number(targetIncome) / totalMinutesMonth;
    
    // Quantos minutos leva para fazer 1000 pontos
    const minutesFor1k = 1000 / Number(machineSPM);
    
    // Valor sugerido por 1000 pontos
    const suggestedValue = costPerMinute * minutesFor1k;
    const newVal = Number(suggestedValue.toFixed(2));
    
    setValuePerThousand(newVal);
    setShowValueHelper(false);
    saveAtelierDefaults({ valuePerThousand: newVal, targetIncome, workHoursMonth, machineSPM });
    toast.success('Valor por mil pontos salvo no seu ateliê!');
  };

  const calculate = () => {
    const qty = Math.max(1, typeof quantity === 'number' && quantity > 0 ? quantity : 1);
    const p = typeof points === 'number' ? points : 0;
    const tMaquina = typeof timeMin === 'number' ? timeMin : 0;
    const tPrep = typeof prepFinishTimeMin === 'number' ? prepFinishTimeMin : 0;
    const vPer1k = typeof valuePerThousand === 'number' ? valuePerThousand : 0;
    const labor = typeof laborCostPerHour === 'number' ? laborCostPerHour : 25;
    const energy = typeof energyCost === 'number' ? energyCost : 18.75;
    const maintenanceRate = typeof maintenanceCostPerHour === 'number' ? maintenanceCostPerHour : 3;
    const depreciationRate = typeof depreciationCostPerHour === 'number' ? depreciationCostPerHour : 1.5;
    
    // 1. Custo dos pontos (desgaste mecânico / base por mil pontos)
    const custoBordado = (p / 1000) * vPer1k;
    
    // 2. Tempos em horas
    const tempoMaquinaHoras = tMaquina / 60;
    const tempoTotalArtesaoHoras = (tMaquina + tPrep) / 60;
    
    // 3. Custos atrelados à máquina (usam apenas o tempo de máquina rodando)
    const custoEnergiaValue = tempoMaquinaHoras * energy;
    const custoManutencaoValue = tempoMaquinaHoras * maintenanceRate;
    const custoDepreciacaoValue = tempoMaquinaHoras * depreciationRate;
    
    // 4. Mão de obra do artesão (tempo de máquina acompanhada + tempo de preparação e acabamento)
    const custoLaborValue = tempoTotalArtesaoHoras * labor;
    
    // 5. Linha e Bobina (manual ou automático por 1.000 pontos)
    let custoLinhaValue = 0;
    if (threadCalculationMode === 'manual') {
      custoLinhaValue = typeof manualThreadCost === 'number' ? manualThreadCost : 0;
    } else {
      const threadRate = typeof threadRatePerThousand === 'number' ? threadRatePerThousand : 0.08;
      custoLinhaValue = (p / 1000) * threadRate;
    }
    
    // 6. Custo da Matriz (por peça)
    const mCostTotal = typeof matrixCost === 'number' ? matrixCost : 0;
    const custoMatrizUnitario = (matrixSplit && qty > 1) ? (mCostTotal / qty) : mCostTotal;
    
    // 7. Materiais
    const somaMateriais = (list: MaterialItem[]) => list.reduce((acc, item) => acc + (item.cost * item.quantity), 0);
    const somaSupplies = supplies.reduce((acc, val) => acc + val, 0);

    // Se a peça for fornecida pelo cliente, custo de tecido base é R$ 0
    const custoTecidos = pieceProvidedBy === 'client' ? 0 : somaMateriais(fabrics);
    const custoEntretelas = somaMateriais(interlinings);
    const custoOutros = somaMateriais(materials) + somaSupplies;

    // 8. Custo unitário de produção direto (por peça)
    const custoUnitarioDireto = custoBordado + custoEnergiaValue + custoLaborValue + custoLinhaValue + custoManutencaoValue + custoDepreciacaoValue + custoMatrizUnitario + custoTecidos + custoEntretelas + custoOutros;
    
    // 9. Outras despesas de venda (por peça)
    const outrasDespesasPorPeca = typeof otherSalesExpenses === 'number' ? otherSalesExpenses : 0;
    const custoUnitarioTotal = custoUnitarioDireto + outrasDespesasPorPeca;

    // 10. Margem de Lucro x Markup x Taxas de Pagamento
    const profitPct = typeof profitPercent === 'number' ? profitPercent : 0;
    const feePct = typeof paymentFeePercent === 'number' ? paymentFeePercent : 0;
    
    let lucroUnitario = 0;
    let precoUnitarioFinal = 0;
    let taxaPagamentoUnitario = 0;

    if (pricingStrategy === 'margin') {
      // Margem Real (% sobre a venda final)
      const totalDeducoesPct = (profitPct + feePct) / 100;
      if (totalDeducoesPct < 0.99) {
        precoUnitarioFinal = custoUnitarioTotal / (1 - totalDeducoesPct);
        lucroUnitario = precoUnitarioFinal * (profitPct / 100);
        taxaPagamentoUnitario = precoUnitarioFinal * (feePct / 100);
      } else {
        lucroUnitario = custoUnitarioTotal * (profitPct / 100);
        precoUnitarioFinal = custoUnitarioTotal + lucroUnitario;
        taxaPagamentoUnitario = 0;
      }
    } else {
      // Markup (acréscimo sobre o custo)
      lucroUnitario = custoUnitarioTotal * (profitPct / 100);
      const precoAntesTaxa = custoUnitarioTotal + lucroUnitario;
      if (feePct > 0 && feePct < 99) {
        precoUnitarioFinal = precoAntesTaxa / (1 - feePct / 100);
        taxaPagamentoUnitario = precoUnitarioFinal * (feePct / 100);
      } else {
        precoUnitarioFinal = precoAntesTaxa;
        taxaPagamentoUnitario = 0;
      }
    }

    // Totais do lote / encomenda de X peças
    const custoTotalLote = custoUnitarioTotal * qty;
    const lucroTotalLote = lucroUnitario * qty;
    const precoTotalLote = precoUnitarioFinal * qty;

    setResults({ 
      totalCost: custoTotalLote, 
      profit: lucroTotalLote, 
      finalPrice: precoTotalLote,
      quantity: qty,
      unitCost: custoUnitarioTotal,
      unitPrice: precoUnitarioFinal,
      unitProfit: lucroUnitario,
      custoBordado,
      custoEnergia: custoEnergiaValue,
      custoLabor: custoLaborValue,
      custoLinha: custoLinhaValue,
      custoManutencao: custoManutencaoValue,
      custoDepreciacao: custoDepreciacaoValue,
      custoMatrizUnitario,
      custoMatrizTotal: mCostTotal,
      custoTecidos,
      custoEntretelas,
      custoOutros,
      taxaPagamentoValor: taxaPagamentoUnitario * qty,
      outrasDespesasValor: outrasDespesasPorPeca * qty,
      tempoTotalMin: (tMaquina + tPrep),
      tempoPrepMin: tPrep,
      tempoMaquinaMin: tMaquina,
      pieceProvidedBy,
      pricingStrategy
    });
    setShowResult(true);
  };

  const calculateDepreciationPerHour = () => {
    const purchase = typeof machinePurchaseValue === 'number' ? machinePurchaseValue : 6000;
    const residual = typeof machineResidualValue === 'number' ? machineResidualValue : 1500;
    const years = typeof machineLifespanYears === 'number' ? machineLifespanYears : 5;
    const hoursMo = typeof machineUsageHoursMonth === 'number' ? machineUsageHoursMonth : 50;
    
    const totalHours = years * hoursMo * 12;
    const depreciableAmount = Math.max(0, purchase - residual);
    
    if (totalHours <= 0) return;
    const perHour = depreciableAmount / totalHours;
    const newRate = Number(perHour.toFixed(2));
    setDepreciationCostPerHour(newRate);
    setShowDepreciationHelper(false);
    saveAtelierDefaults({
      depreciationCostPerHour: newRate,
      machinePurchaseValue: purchase,
      machineResidualValue: residual,
      machineLifespanYears: years,
      machineUsageHoursMonth: hoursMo
    });
    toast.success('Depreciação salva no padrão do seu ateliê!');
  };

  const calculateMaintenancePerHour = () => {
    const annualEst = typeof maintenanceAnnualEstimate === 'number' ? maintenanceAnnualEstimate : 360;
    const hoursMo = typeof maintenanceHoursMonth === 'number' ? maintenanceHoursMonth : 10;
    const totalHoursYear = hoursMo * 12;
    if (totalHoursYear <= 0) return;
    const perHour = annualEst / totalHoursYear;
    const newRate = Number(perHour.toFixed(2));
    setMaintenanceCostPerHour(newRate);
    setShowMaintenanceHelper(false);
    saveAtelierDefaults({ maintenanceCostPerHour: newRate, maintenanceAnnualEstimate: annualEst, maintenanceHoursMonth: hoursMo });
    toast.success('Reserva de manutenção salva no padrão do seu ateliê!');
  };

  const calculateEnergy = () => {
    const totalHours = Number(hoursPerDay) * Number(daysPerMonth);
    if (totalHours === 0) return;
    const perHour = Number(totalBill) / totalHours;
    const newRate = Number(perHour.toFixed(2));
    setEnergyCost(newRate);
    setShowEnergyHelper(false);
    saveAtelierDefaults({ energyCost: newRate, totalBill, hoursPerDay, daysPerMonth });
    toast.success('Custo de energia salvo no padrão do seu ateliê!');
  };

  const calculateInterliningCost = () => {
    // Area in cm2
    const hoopArea = hoopHeight * hoopWidth;
    // Area of 1m of roll in cm2
    const rollArea = 100 * interliningRollWidth;
    const costPerCm2 = interliningPricePerMeter / rollArea;
    const total = hoopArea * costPerCm2;
    
    const newItem = { 
      id: Math.random().toString(36).substr(2, 9), 
      name: `Corte ${hoopHeight}x${hoopWidth}cm`, 
      cost: Number(total.toFixed(2)), 
      quantity: 1 
    };
    setInterlinings([...interlinings, newItem]);
    toast.success('Corte de entretela adicionado!');
  };

  const calculateFabricCost = () => {
    const cutArea = fabricCutHeight * fabricCutWidth;
    const rollArea = 100 * fabricRollWidth;
    const costPerCm2 = fabricPricePerMeter / rollArea;
    const total = cutArea * costPerCm2;
    
    const nameLabel = fabricNameInput.trim() 
      ? `${fabricNameInput.trim()} (${fabricCutHeight}x${fabricCutWidth}cm)` 
      : `Tecido ${fabricCutHeight}x${fabricCutWidth}cm`;

    const newItem = { 
      id: Math.random().toString(36).substr(2, 9), 
      name: nameLabel, 
      cost: Number(total.toFixed(2)), 
      quantity: 1 
    };
    setFabrics([...fabrics, newItem]);
    toast.success('Corte de tecido adicionado!');
  };

  const handleSave = async () => {
    if (!user || !results) {
      if (!results) toast.error('Calcule o orçamento antes de salvar!');
      return;
    }
    
    // Safety check for mandatory numeric fields
    const safePoints = typeof points === 'number' ? points : 0;
    const safeTimeMin = typeof timeMin === 'number' ? timeMin : 0;
    const safeValuePerThousand = typeof valuePerThousand === 'number' ? valuePerThousand : 0;
    const safeEnergy = typeof energyCost === 'number' ? energyCost : 0;
    const safeLabor = typeof laborCostPerHour === 'number' ? laborCostPerHour : 0;

    setSaving(true);
    const saveToastId = toast.loading('Gravando seu orçamento...');
    
    try {
      const quoteData: Partial<Quote> = {
        userId: user.uid,
        projectName: projectName || 'Projeto sem nome',
        clientName: clientName || '',
        points: safePoints,
        valuePerThousandPoints: safeValuePerThousand,
        timeMinutes: safeTimeMin,
        energyCostPerHour: safeEnergy,
        laborCostPerHour: safeLabor,
        maintenanceCostPerHour: typeof maintenanceCostPerHour === 'number' ? maintenanceCostPerHour : 3,
        fabrics: fabrics.map(f => ({ ...f, cost: Number(f.cost) || 0, quantity: Number(f.quantity) || 1 })),
        interlinings: interlinings.map(i => ({ ...i, cost: Number(i.cost) || 0, quantity: Number(i.quantity) || 1 })),
        materials: materials.map(m => ({ ...m, cost: Number(m.cost) || 0, quantity: Number(m.quantity) || 1 })),
        supplies: (supplies || []).map(s => Number(s) || 0),
        productImage: productImage || '',
        clientLogo: clientLogo || '',
        profitPercentage: Number(profitPercent) || 0,
        totalCost: Number(results.totalCost.toFixed(2)) || 0,
        finalPrice: Number(results.finalPrice.toFixed(2)) || 0,
        // Novos campos
        quantity: results.quantity || 1,
        pieceProvidedBy,
        prepFinishTimeMin: typeof prepFinishTimeMin === 'number' ? prepFinishTimeMin : 0,
        depreciationCostPerHour: typeof depreciationCostPerHour === 'number' ? depreciationCostPerHour : 1.5,
        threadCalculationMode,
        threadRatePerThousand: typeof threadRatePerThousand === 'number' ? threadRatePerThousand : 0.08,
        manualThreadCost: typeof manualThreadCost === 'number' ? manualThreadCost : 0,
        matrixCost: typeof matrixCost === 'number' ? matrixCost : 0,
        matrixSplit,
        paymentFeePercent: typeof paymentFeePercent === 'number' ? paymentFeePercent : 0,
        otherSalesExpenses: typeof otherSalesExpenses === 'number' ? otherSalesExpenses : 0,
        pricingStrategy,
        unitCost: Number(results.unitCost.toFixed(2)) || 0,
        unitPrice: Number(results.unitPrice.toFixed(2)) || 0,
        totalPrice: Number(results.finalPrice.toFixed(2)) || 0,
        updatedAt: new Date().toISOString(),
      };

      const quoteId = editId || `quote_${Date.now()}`;
      const fullQuoteObj: Quote = {
        id: quoteId,
        createdAt: quoteData.createdAt || new Date().toISOString(),
        ...quoteData,
      } as Quote;

      // Always save locally so the user never loses their calculation
      try {
        const localRaw = localStorage.getItem(localQuotesKey(user?.uid));
        const localQuotes: Quote[] = localRaw ? JSON.parse(localRaw) : [];
        const existingIdx = localQuotes.findIndex(q => q.id === quoteId);
        if (existingIdx >= 0) {
          localQuotes[existingIdx] = fullQuoteObj;
        } else {
          localQuotes.unshift(fullQuoteObj);
        }
        localStorage.setItem(localQuotesKey(user?.uid), JSON.stringify(localQuotes));
      } catch (lErr) {
        console.warn("Local storage save error:", lErr);
      }

      // Sync with Firestore
      try {
        if (editId) {
          await updateDoc(doc(db, 'quotes', editId), quoteData);
        } else {
          quoteData.createdAt = fullQuoteObj.createdAt;
          await addDoc(collection(db, 'quotes'), quoteData);
        }
      } catch (fErr) {
        console.warn("Firestore sync notice (saved locally):", fErr);
      }

      toast.success(editId ? 'Orçamento atualizado!' : 'Orçamento salvo no painel!', { id: saveToastId });
      setTimeout(() => navigate('/'), 1000);
    } catch (err) {
      console.error('Save error details:', err);
      toast.dismiss(saveToastId);
      toast.error('Erro ao salvar orçamento. Tente novamente.');
    } finally {
      setTimeout(() => setSaving(false), 1200);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, setter: (val: string) => void) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.error('A imagem é muito grande. Use uma de até 2MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => setter(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const exportPDF = (type: 'tech' | 'receipt' | 'client') => {
    if (!results) {
      toast.error('Calcule o orçamento antes de exportar o PDF!');
      return;
    }

    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 18;
      let yPos = 18;

      const ensureSpace = (needed: number, sectionTitle?: string) => {
        if (yPos + needed > pageHeight - margin) {
          doc.addPage();
          yPos = margin;
          if (sectionTitle) {
            doc.setFont('times', 'bold');
            doc.setFontSize(10);
            doc.setTextColor(120, 120, 120);
            doc.text(`${sectionTitle} (Continuação)`, margin, yPos);
            yPos += 8;
          }
          return true;
        }
        return false;
      };

      const getImageFormat = (dataUrl: string): string => {
        if (dataUrl.startsWith('data:image/png')) return 'PNG';
        if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
        if (dataUrl.startsWith('data:image/gif')) return 'GIF';
        return 'JPEG';
      };

      // Header Brand
      let title = '';
      if (type === 'tech') title = 'FICHA TÉCNICA DE PRODUÇÃO';
      else if (type === 'receipt') title = 'RECIBO DE SERVIÇO';
      else title = 'ORÇAMENTO PARA CLIENTE';

      // Header Logo (client logo if provided)
      if (clientLogo) {
        try {
          const fmt = getImageFormat(clientLogo);
          doc.addImage(clientLogo, fmt, pageWidth - 45, yPos - 3, 25, 25);
        } catch (e) {
          console.error('Logo export error', e);
        }
      }

      doc.setFont('times', 'bold');
      doc.setFontSize(20);
      doc.setTextColor(74, 74, 48); // Brand Olive
      doc.text(title, margin, yPos + 6);

      doc.setFont('times', 'italic');
      doc.setFontSize(10);
      doc.setTextColor(130, 130, 110);
      doc.text('Diane Arts • Precificação de Bordado Profissional', margin, yPos + 13);

      doc.setDrawColor(218, 203, 181); // Brand Sand
      doc.setLineWidth(0.5);
      doc.line(margin, yPos + 16, pageWidth - margin, yPos + 16);

      yPos += 22;

      // Product Image if present
      if ((type === 'tech' || type === 'client') && productImage) {
        try {
          const maxWidth = 70;
          const maxHeight = 45;
          let imgWidth = maxWidth;
          let imgHeight = maxHeight;

          try {
            const imgProps = doc.getImageProperties(productImage);
            if (imgProps && imgProps.width && imgProps.height) {
              const ratio = imgProps.width / imgProps.height;
              imgWidth = maxWidth;
              imgHeight = maxWidth / ratio;
              if (imgHeight > maxHeight) {
                imgHeight = maxHeight;
                imgWidth = maxHeight * ratio;
              }
            }
          } catch (_) {
            imgWidth = 55;
            imgHeight = 38;
          }

          ensureSpace(imgHeight + 10);
          const fmt = getImageFormat(productImage);
          doc.addImage(productImage, fmt, (pageWidth - imgWidth) / 2, yPos, imgWidth, imgHeight);
          yPos += imgHeight + 8;
        } catch (e) {
          console.error('Product image export error', e);
        }
      }

      // Project Info Box
      ensureSpace(34);
      doc.setFillColor(248, 246, 240); // Soft beige background
      doc.roundedRect(margin, yPos, pageWidth - (margin * 2), 28, 2, 2, 'F');
      doc.setDrawColor(218, 203, 181);
      doc.roundedRect(margin, yPos, pageWidth - (margin * 2), 28, 2, 2, 'S');

      doc.setFontSize(10.5);
      doc.setTextColor(40, 40, 40);
      doc.setFont('times', 'bold');
      doc.text(`Projeto: ${projectName || 'Bordado Personalizado'}`, margin + 4, yPos + 6);
      
      doc.setFont('times', 'normal');
      doc.setFontSize(9.5);
      doc.text(`Cliente: ${clientName || 'N/A'}`, margin + 4, yPos + 13);
      doc.text(`Data: ${new Date().toLocaleDateString('pt-BR')}`, margin + 4, yPos + 20);
      
      const qty = Number(results.quantity) || 1;
      doc.text(`Quantidade: ${qty} peça(s) ${qty > 1 ? '(Produção em Lote)' : '(Peça Única)'}`, margin + 4, yPos + 26);
      
      const fornecimento = results.pieceProvidedBy === 'client' 
        ? 'Peça do Cliente (Tecido R$ 0,00)' 
        : 'Peça da Artesã (Tecido próprio incluso)';
      doc.text(`Fornecimento: ${fornecimento}`, pageWidth / 2, yPos + 13);
      
      const strategyText = results.pricingStrategy === 'margin' ? 'Margem Real' : 'Markup';
      doc.text(`Estratégia: ${strategyText} (${profitPercent}% de lucro)`, pageWidth / 2, yPos + 20);

      yPos += 34;

      if (type === 'tech') {
        // === 1. ESPECIFICAÇÕES TÉCNICAS ===
        ensureSpace(38, 'ESPECIFICAÇÕES TÉCNICAS');
        doc.setFont('times', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(74, 74, 48);
        doc.text('1. ESPECIFICAÇÕES TÉCNICAS DA PRODUÇÃO', margin, yPos);
        yPos += 6;

        doc.setFont('times', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(50, 50, 50);

        const pts = typeof points === 'number' ? points : 0;
        doc.text(`• Total de Pontos por Peça: ${pts.toLocaleString('pt-BR')} pontos ${qty > 1 ? `(Total Lote: ${(pts * qty).toLocaleString('pt-BR')} pts)` : ''}`, margin + 3, yPos);
        yPos += 5.5;

        const tMaq = Number(results.tempoMaquinaMin) || 0;
        const tPrep = Number(results.tempoPrepMin) || 0;
        const tTot = Number(results.tempoTotalMin) || (tMaq + tPrep);
        doc.text(`• Tempo de Máquina (Bordando): ${tMaq} minutos por peça`, margin + 3, yPos);
        yPos += 5.5;
        doc.text(`• Preparação e Acabamento (Manual): ${tPrep} minutos por peça`, margin + 3, yPos);
        yPos += 5.5;
        doc.text(`• Tempo Total Dedicado: ${tTot} minutos por peça ${qty > 1 ? `(Total Lote: ${tTot * qty} min / ${((tTot * qty) / 60).toFixed(1)}h)` : ''}`, margin + 3, yPos);
        yPos += 5.5;

        if (Number(results.custoMatrizTotal) > 0) {
          const mTot = Number(results.custoMatrizTotal);
          const mUnit = Number(results.custoMatrizUnitario) || mTot;
          doc.text(`• Matriz do Bordado: R$ ${mTot.toFixed(2)} ${qty > 1 ? `(Rateio: R$ ${mUnit.toFixed(2)} por peça)` : ''}`, margin + 3, yPos);
          yPos += 5.5;
        }

        yPos += 3;

        // === 2. MATERIAIS E INSUMOS ===
        ensureSpace(30, 'MATERIAIS E INSUMOS');
        doc.setFont('times', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(74, 74, 48);
        doc.text('2. MATERIAIS, TECIDOS E ENTRETELAS', margin, yPos);
        yPos += 6;

        doc.setFontSize(9.5);
        if (results.pieceProvidedBy === 'client') {
          doc.setFont('times', 'italic');
          doc.setTextColor(46, 125, 50);
          doc.text('* Peça base fornecida pelo cliente (tecido principal com custo R$ 0,00 no orçamento).', margin + 3, yPos);
          yPos += 5.5;
        }

        doc.setFont('times', 'normal');
        doc.setTextColor(50, 50, 50);
        const allMaterials = [...fabrics, ...interlinings, ...materials];
        if (allMaterials.length === 0) {
          doc.setFont('times', 'italic');
          doc.text('• Nenhum material adicional cadastrado.', margin + 3, yPos);
          yPos += 5.5;
        } else {
          allMaterials.forEach(m => {
            ensureSpace(6);
            const mName = m.name || 'Insumo';
            const mQty = Number(m.quantity) || 1;
            const mCost = Number(m.cost) || 0;
            doc.text(`• ${mName}: ${mQty} un x R$ ${mCost.toFixed(2)} = R$ ${(mQty * mCost).toFixed(2)}`, margin + 3, yPos);
            yPos += 5;
          });
        }

        yPos += 3;

        // === 3. RESUMO FINANCEIRO DETALHADO ===
        ensureSpace(58, 'RESUMO FINANCEIRO');
        doc.setFont('times', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(74, 74, 48);
        doc.text('3. DETALHAMENTO DE CUSTOS DE PRODUÇÃO (POR PEÇA)', margin, yPos);
        yPos += 6;

        doc.setFont('times', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(50, 50, 50);

        // Pontos
        doc.text(`• Custo dos Pontos (Bordado/Máquina): R$ ${Number(results.custoBordado || 0).toFixed(2)}`, margin + 3, yPos);
        yPos += 5;
        // Mão de obra
        doc.text(`• Mão de Obra Especializada (${tTot} min): R$ ${Number(results.custoLabor || 0).toFixed(2)}`, margin + 3, yPos);
        yPos += 5;
        // Energia elétrica (separada)
        doc.text(`• Energia Elétrica (${tMaq} min na máquina): R$ ${Number(results.custoEnergia || 0).toFixed(2)}`, margin + 3, yPos);
        yPos += 5;
        // Linha e Bobina (separada)
        doc.text(`• Consumo de Linha e Bobina: R$ ${Number(results.custoLinha || 0).toFixed(2)}`, margin + 3, yPos);
        yPos += 5;
        // Reserva de Manutenção
        doc.text(`• Reserva Conserto/Revisão da Máquina (Caixinha): R$ ${Number(results.custoManutencao || 0).toFixed(2)}`, margin + 3, yPos);
        yPos += 5;
        // Depreciação
        doc.text(`• Depreciação da Máquina (Desgaste e Renovação): R$ ${Number(results.custoDepreciacao || 0).toFixed(2)}`, margin + 3, yPos);
        yPos += 5;
        // Matriz
        if (Number(results.custoMatrizUnitario) > 0) {
          doc.text(`• Matriz do Bordado: R$ ${Number(results.custoMatrizUnitario || 0).toFixed(2)}`, margin + 3, yPos);
          yPos += 5;
        }
        // Tecidos e Entretelas
        const matsTotal = Number(results.custoTecidos || 0) + Number(results.custoEntretelas || 0) + Number(results.custoOutros || 0);
        doc.text(`• Tecidos, Entretelas e Insumos: R$ ${matsTotal.toFixed(2)}`, margin + 3, yPos);
        yPos += 5;
        // Taxas de pagamento
        if (Number(results.taxaPagamentoValor) > 0) {
          const taxaUnit = qty > 0 ? (Number(results.taxaPagamentoValor) / qty) : Number(results.taxaPagamentoValor);
          doc.text(`• Taxa da Maquininha/Cartão: R$ ${taxaUnit.toFixed(2)} / peça`, margin + 3, yPos);
          yPos += 5;
        }
        // Embalagem e despesas de venda
        if (Number(results.outrasDespesasValor) > 0) {
          const despUnit = qty > 0 ? (Number(results.outrasDespesasValor) / qty) : Number(results.outrasDespesasValor);
          doc.text(`• Embalagem e Despesas de Venda: R$ ${despUnit.toFixed(2)} / peça`, margin + 3, yPos);
          yPos += 5;
        }

        yPos += 4;

        // === 4. TOTAIS, LUCRO E PREÇO DE VENDA ===
        ensureSpace(38, 'RESULTADO FINAL');
        doc.setFillColor(245, 245, 235);
        const boxHeight = qty > 1 ? 34 : 26;
        doc.roundedRect(margin, yPos, pageWidth - (margin * 2), boxHeight, 2, 2, 'F');
        doc.setDrawColor(218, 203, 181);
        doc.roundedRect(margin, yPos, pageWidth - (margin * 2), boxHeight, 2, 2, 'S');

        doc.setFont('times', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(40, 40, 40);

        const unitCost = Number(results.unitCost || 0);
        const totalCost = Number(results.totalCost || 0);
        const profit = Number(results.profit || 0);
        const unitPrice = Number(results.unitPrice || 0);
        const finalPrice = Number(results.finalPrice || 0);

        if (qty > 1) {
          doc.text(`Custo Unitário: R$ ${unitCost.toFixed(2)}   |   Custo Total do Lote (${qty} un): R$ ${totalCost.toFixed(2)}`, margin + 5, yPos + 7);
          doc.text(`Lucro Total (${profitPercent}% ${strategyText}): R$ ${profit.toFixed(2)}`, margin + 5, yPos + 13);

          doc.setFont('times', 'bold');
          doc.setFontSize(12);
          doc.setTextColor(74, 74, 48);
          doc.text(`SUGESTÃO UNITÁRIA: R$ ${unitPrice.toFixed(2)} / peça`, margin + 5, yPos + 21);
          doc.setFontSize(13);
          doc.text(`VALOR TOTAL DO LOTE: R$ ${finalPrice.toFixed(2)}`, margin + 5, yPos + 29);
        } else {
          doc.text(`Custo de Produção: R$ ${unitCost.toFixed(2)}   |   Lucro (${profitPercent}% ${strategyText}): R$ ${profit.toFixed(2)}`, margin + 5, yPos + 8);

          doc.setFont('times', 'bold');
          doc.setFontSize(14);
          doc.setTextColor(74, 74, 48);
          doc.text(`SUGESTÃO DE VENDA: R$ ${finalPrice.toFixed(2)}`, margin + 5, yPos + 19);
        }

        yPos += boxHeight + 8;
      } else if (type === 'client') {
        // === CLIENT QUOTE VIEW ===
        ensureSpace(38, 'DETALHAMENTO');
        doc.setFont('times', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(74, 74, 48);
        doc.text('DETALHAMENTO DO ORÇAMENTO', margin, yPos);
        yPos += 7;

        doc.setFont('times', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(50, 50, 50);

        const pts = typeof points === 'number' ? points : 0;
        const tTot = results.tempoTotalMin || (typeof timeMin === 'number' ? timeMin : 0);

        doc.text(`• Descrição do Serviço: Bordado computadorizado personalizado de alta precisão.`, margin + 3, yPos);
        yPos += 6;
        doc.text(`• Quantidade: ${qty} unidade(s) ${qty > 1 ? '(Produção em lote)' : ''}.`, margin + 3, yPos);
        yPos += 6;
        doc.text(`• Total de Pontos por Peça: ${pts.toLocaleString('pt-BR')} pontos.`, margin + 3, yPos);
        yPos += 6;
        doc.text(`• Tempo de Produção Estimado: ${tTot} minutos por peça.`, margin + 3, yPos);
        yPos += 6;
        doc.text(`• Peça Base: ${results.pieceProvidedBy === 'client' ? 'Fornecida pelo cliente' : 'Fornecida pela artesã'}.`, margin + 3, yPos);
        yPos += 10;

        ensureSpace(50, 'MEMÓRIA DE CÁLCULO');
        doc.setFont('times', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(74, 74, 48);
        doc.text('Memória de Cálculo e Composição de Custos:', margin, yPos);
        yPos += 6;

        doc.setFont('times', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(60, 60, 60);

        doc.text(`• Bordado e Pontos: R$ ${Number(results.custoBordado || 0).toFixed(2)}`, margin + 3, yPos);
        yPos += 5;
        doc.text(`• Mão de Obra Especializada: R$ ${Number(results.custoLabor || 0).toFixed(2)}`, margin + 3, yPos);
        yPos += 5;
        doc.text(`• Energia Elétrica: R$ ${Number(results.custoEnergia || 0).toFixed(2)}`, margin + 3, yPos);
        yPos += 5;
        doc.text(`• Linhas e Bobina: R$ ${Number(results.custoLinha || 0).toFixed(2)}`, margin + 3, yPos);
        yPos += 5;
        doc.text(`• Manutenção e Depreciação da Máquina: R$ ${(Number(results.custoManutencao || 0) + Number(results.custoDepreciacao || 0)).toFixed(2)}`, margin + 3, yPos);
        yPos += 5;
        
        const matsTotal = Number(results.custoTecidos || 0) + Number(results.custoEntretelas || 0) + Number(results.custoOutros || 0);
        doc.text(`• Tecidos e Entretelas: R$ ${matsTotal.toFixed(2)} ${results.pieceProvidedBy === 'client' ? '(Tecido base R$ 0,00)' : ''}`, margin + 3, yPos);
        yPos += 5;

        if (Number(results.custoMatrizUnitario) > 0) {
          doc.text(`• Matriz do Bordado: R$ ${Number(results.custoMatrizUnitario || 0).toFixed(2)}`, margin + 3, yPos);
          yPos += 5;
        }

        yPos += 6;

        // Destaque de Preço Final
        ensureSpace(38, 'VALOR FINAL');
        doc.setFillColor(245, 245, 235);
        const boxHeight = qty > 1 ? 34 : 26;
        doc.roundedRect(margin, yPos, pageWidth - (margin * 2), boxHeight, 2, 2, 'F');
        doc.setDrawColor(218, 203, 181);
        doc.roundedRect(margin, yPos, pageWidth - (margin * 2), boxHeight, 2, 2, 'S');

        doc.setFont('times', 'bold');
        doc.setTextColor(74, 74, 48);

        const unitPrice = Number(results.unitPrice || 0);
        const finalPrice = Number(results.finalPrice || 0);

        if (qty > 1) {
          doc.setFontSize(13);
          doc.text(`VALOR UNITÁRIO: R$ ${unitPrice.toFixed(2)} / peça`, margin + 6, yPos + 11);
          doc.setFontSize(16);
          doc.text(`VALOR TOTAL DO LOTE (${qty} peças): R$ ${finalPrice.toFixed(2)}`, margin + 6, yPos + 24);
        } else {
          doc.setFontSize(16);
          doc.text(`VALOR TOTAL: R$ ${finalPrice.toFixed(2)}`, margin + 6, yPos + 16);
        }

        yPos += boxHeight + 10;

        ensureSpace(25);
        doc.setFontSize(9.5);
        doc.setFont('times', 'italic');
        doc.setTextColor(110, 110, 110);
        doc.text('Observações Importantes:', margin, yPos);
        doc.text('• Orçamento válido por 7 dias a partir da data de emissão.', margin, yPos + 5.5);
        doc.text('• Matriz de bordado inclusa conforme especificações aprovadas.', margin, yPos + 11);
        yPos += 18;
      } else {
        // === RECEIPT VIEW ===
        ensureSpace(32, 'DETALHAMENTO DO SERVIÇO');
        doc.setFont('times', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(74, 74, 48);
        doc.text('DETALHAMENTO DO SERVIÇO', margin, yPos);
        yPos += 7;

        doc.setFont('times', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(50, 50, 50);

        doc.text(`• Serviço: Bordado Computadorizado Personalizado`, margin + 3, yPos);
        yPos += 6;
        doc.text(`• Quantidade: ${qty} unidade(s)`, margin + 3, yPos);
        yPos += 6;
        doc.text(`• Peça Base: ${results.pieceProvidedBy === 'client' ? 'Fornecida pelo cliente' : 'Fornecida pela artesã'}`, margin + 3, yPos);
        yPos += 6;

        const unitPrice = Number(results.unitPrice || 0);
        const finalPrice = Number(results.finalPrice || 0);

        if (qty > 1) {
          doc.text(`• Valor Unitário: R$ ${unitPrice.toFixed(2)} / peça`, margin + 3, yPos);
          yPos += 6;
        }

        yPos += 6;

        ensureSpace(32, 'VALOR TOTAL');
        doc.setFillColor(245, 245, 235);
        doc.roundedRect(margin, yPos, pageWidth - (margin * 2), 24, 2, 2, 'F');
        doc.setDrawColor(218, 203, 181);
        doc.roundedRect(margin, yPos, pageWidth - (margin * 2), 24, 2, 2, 'S');

        doc.setFontSize(16);
        doc.setFont('times', 'bold');
        doc.setTextColor(74, 74, 48);
        doc.text(`TOTAL A PAGAR: R$ ${finalPrice.toFixed(2)}`, margin + 6, yPos + 15);
        doc.setTextColor(0, 0, 0);

        yPos += 38;

        ensureSpace(28);
        doc.setDrawColor(120, 120, 120);
        doc.line(margin + 20, yPos, pageWidth - margin - 20, yPos);
        doc.setFontSize(10);
        doc.setFont('times', 'normal');
        doc.setTextColor(80, 80, 80);
        doc.text('Assinatura do Responsável / Quitação', pageWidth / 2, yPos + 5.5, { align: 'center' });
      }

      // Safe filename sanitization
      const safeProject = (projectName || 'Bordado')
        .trim()
        .replace(/[/\\?%*:|"<>]/g, '-')
        .replace(/\s+/g, '_');
      const prefix = type === 'tech' ? 'Ficha_Tecnica' : type === 'client' ? 'Orcamento_Cliente' : 'Recibo';
      doc.save(`${prefix}_${safeProject}.pdf`);

      toast.success(
        type === 'tech' ? 'Ficha Técnica baixada com sucesso!' :
        type === 'client' ? 'Orçamento para o Cliente baixado com sucesso!' :
        'Recibo de Serviço baixado com sucesso!'
      );
    } catch (err) {
      console.error('Erro ao exportar PDF:', err);
      toast.error('Erro ao gerar o PDF. Verifique se os dados estão preenchidos corretamente.');
    }
  };

  return (
    <div className="min-h-screen bg-brand-beige py-8 pb-32">
      <div className="max-w-4xl mx-auto px-4 md:max-w-5xl lg:max-w-6xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
            <img 
              src="https://lh3.googleusercontent.com/d/1xehz3zGTdNhIhxOUVKhxRHxLgTsvHhmi" 
              alt="Precifique Bordado Pro Logo" 
              className="w-48 sm:w-56 md:w-64 h-auto object-contain filter drop-shadow-sm"
              referrerPolicy="no-referrer"
            />
            <h1 className="text-3xl sm:text-4xl font-serif text-brand-olive font-bold tracking-tight">
              {editId ? 'Editar Orçamento' : 'Novo Orçamento'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button 
              variant="outline" 
              onClick={() => setShowManualModal(true)} 
              className="border-2 border-brand-olive text-brand-olive hover:bg-brand-olive/10 font-bold uppercase tracking-wider text-xs gap-2 rounded-xl h-10 cursor-pointer shadow-xs lg:text-sm"
            >
              <BookOpen size={16} /> Passo a Passo (Manual)
            </Button>
            <Button variant="ghost" onClick={() => navigate('/')} className="hover:text-brand-caramel font-bold uppercase tracking-widest text-xs lg:text-sm">
              <ArrowLeft size={18} className="mr-2" /> Painel
            </Button>
          </div>
        </div>

        <div className="grid gap-8">
          {/* Dados Básicos e Encomenda */}
          <Card className="artisanal-card">
            <CardHeader className="pb-2 border-b border-brand-sand/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <CardTitle className="text-brand-olive font-serif text-xl">Informações do Projeto</CardTitle>
                <span className="text-xs font-bold text-brand-olive bg-brand-sand/30 px-3 py-1 rounded-full border border-brand-sand/60 lg:text-sm">
                  {quantity > 1 ? `Encomenda de ${quantity} peças iguais` : 'Peça individual única'}
                </span>
              </div>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-6 pt-6">
              <div className="space-y-2">
                <Label htmlFor="projectName" className="text-xs uppercase tracking-wider font-extrabold text-brand-dark lg:text-sm">Nome do Projeto</Label>
                <Input 
                  id="projectName" 
                  value={projectName} 
                  onChange={e => setProjectName(e.target.value)} 
                  placeholder="Ex: Toalha Batizado Marina" 
                  className="sand-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="clientName" className="text-xs uppercase tracking-wider font-extrabold text-brand-dark lg:text-sm">Nome do Cliente</Label>
                <Input 
                  id="clientName" 
                  value={clientName} 
                  onChange={e => setClientName(e.target.value)} 
                  placeholder="Opcional" 
                  className="sand-input"
                />
              </div>

              {/* 1. Quantidade de Peças Iguais */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="quantity" className="text-xs uppercase tracking-wider font-extrabold text-brand-dark flex items-center gap-1.5 lg:text-sm">
                    <Package size={15} className="text-brand-caramel" />
                    Quantidade de Peças Iguais
                  </Label>
                  {quantity > 1 && (
                    <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                      Cálculo Unitário & Lote
                    </span>
                  )}
                </div>
                <Input 
                  id="quantity" 
                  type="number"
                  min={1}
                  value={quantity} 
                  onChange={e => setQuantity(Math.max(1, Number(e.target.value) || 1))} 
                  onFocus={e => e.target.select()}
                  className="sand-input font-bold"
                  placeholder="1"
                />
                <p className="text-[10px] text-brand-muted font-bold">
                  {quantity > 1 
                    ? `A planilha calculará o custo e preço de 1 peça e o total das ${quantity} peças.`
                    : '1 peça avulsa. Aumente caso vá bordar várias peças iguais da mesma matriz.'}
                </p>
              </div>

              {/* 6. Opção de quem fornece a peça base */}
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-wider font-extrabold text-brand-dark block lg:text-sm">
                  Quem Fornece a Peça Base?
                </Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPieceProvidedBy('artisan')}
                    className={`p-3 rounded-xl border-2 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      pieceProvidedBy === 'artisan'
                        ? 'bg-brand-olive text-white border-brand-olive shadow-sm'
                        : 'bg-white text-stone-600 border-brand-sand hover:bg-brand-sand/15'
                    }`}
                  >
                    🧵 Artesã Fornece
                  </button>
                  <button
                    type="button"
                    onClick={() => setPieceProvidedBy('client')}
                    className={`p-3 rounded-xl border-2 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      pieceProvidedBy === 'client'
                        ? 'bg-brand-olive text-white border-brand-olive shadow-sm'
                        : 'bg-white text-stone-600 border-brand-sand hover:bg-brand-sand/15'
                    }`}
                  >
                    👤 Cliente Traz
                  </button>
                </div>
                <p className="text-[10px] text-brand-muted font-bold">
                  {pieceProvidedBy === 'client' 
                    ? '✨ Tecido base do cliente: o custo do tecido fica zerado e você cobra apenas o bordado!' 
                    : 'A artesã comprou o tecido/peça (toalha, body, fralda) e o custo entra no orçamento.'}
                </p>
              </div>

              {/* 5. Custo de criação ou compra da matriz */}
              <div className="space-y-2 md:col-span-2 pt-2 border-t border-brand-sand/40">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <Label htmlFor="matrixCost" className="text-xs uppercase tracking-wider font-extrabold text-brand-dark flex items-center gap-1.5 lg:text-sm">
                    <Scissors size={14} className="text-brand-caramel" />
                    Custo de Criação ou Compra da Matriz (R$)
                  </Label>
                  <span className="text-[10px] text-brand-muted font-bold">
                    Coloque R$ 0,00 se a matriz já for do seu acervo ou fornecida pelo cliente
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-4 items-center">
                  <Input 
                    id="matrixCost" 
                    type="number" 
                    step="0.01" 
                    value={matrixCost === '' ? '' : matrixCost} 
                    onChange={e => setMatrixCost(e.target.value === '' ? '' : Number(e.target.value))} 
                    onFocus={e => e.target.select()}
                    className="sand-input"
                    placeholder="0"
                  />
                  {quantity > 1 && typeof matrixCost === 'number' && matrixCost > 0 ? (
                    <label className="flex items-center gap-2.5 bg-amber-50 p-2.5 rounded-xl border border-amber-200 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={matrixSplit} 
                        onChange={e => setMatrixSplit(e.target.checked)} 
                        className="w-4 h-4 rounded text-brand-olive accent-brand-olive cursor-pointer"
                      />
                      <span className="text-xs font-bold text-amber-950 lg:text-sm">
                        Ratear entre as {quantity} peças: <strong className="text-[#2E7D32]">R$ {(matrixCost / quantity).toFixed(2)} / peça</strong>
                      </span>
                    </label>
                  ) : (
                    <div className="text-xs text-brand-muted italic lg:text-sm">
                      {typeof matrixCost === 'number' && matrixCost > 0 
                        ? `Custo total de R$ ${matrixCost.toFixed(2)} aplicado integralmente neste bordado.`
                        : 'Sem custo adicional de matriz.'}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Dados de Bordado e Máquina */}
          <Card className="artisanal-card">
            <CardHeader className="pb-2 border-b border-brand-sand/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-brand-olive font-serif text-xl">Bordado e Custos Fixos do Ateliê</CardTitle>
                  <p className="text-[11px] text-stone-600 font-medium mt-0.5">
                    Seus custos de mão de obra (salário), energia e máquina ficam salvos automaticamente para os próximos orçamentos.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleManualSaveAtelierProfile}
                    className="border-2 border-brand-olive text-brand-olive hover:bg-brand-olive hover:text-white font-bold uppercase text-[10px] tracking-wider rounded-xl h-8 px-3 cursor-pointer shadow-2xs gap-1.5"
                    title="Salva seus custos fixos atuais para que novos orçamentos já venham preenchidos"
                  >
                    <Save size={13} /> Salvar Padrão do Ateliê
                  </Button>
                  <span className="text-xs font-bold text-amber-900 bg-amber-100/80 px-3 py-1 rounded-full border border-amber-300 flex items-center gap-1.5 self-start sm:self-auto shadow-2xs lg:text-sm">
                    <Wrench size={13} className="text-amber-700" /> Reserva Máquina Ativa
                  </span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-8 pt-6">
              <div className="space-y-6">
                <div className="space-y-3">
                  <Label htmlFor="points" className="text-xs uppercase tracking-wider font-extrabold text-brand-dark lg:text-sm">Total de Pontos (Matrix)</Label>
                  <Input 
                    id="points" 
                    type="number" 
                    min="0"
                    value={points === '' ? '' : points} 
                    onChange={e => setPoints(e.target.value === '' ? '' : Math.max(0, Math.round(Number(e.target.value))))} 
                    onFocus={e => e.target.select()}
                    className="sand-input h-14 text-lg"
                    placeholder="Ex: 5000"
                  />
                  <p className="text-xs text-brand-dark italic font-bold lg:text-sm">Total de pontos da matriz (ex: 12277).</p>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="valuePerThousand" className="text-xs uppercase tracking-wider font-extrabold text-brand-dark lg:text-sm">Valor por 1.000 Pontos (R$)</Label>
                    <button 
                      onClick={() => setShowValueHelper(!showValueHelper)}
                      className="text-[10px] text-brand-caramel font-black underline uppercase"
                    >
                      Ajuda para definir valor?
                    </button>
                  </div>

                  {showValueHelper ? (
                     <div className="p-4 bg-brand-sand/20 rounded-2xl space-y-4 border-2 border-brand-sand">
                        <div className="grid grid-cols-1 gap-3">
                          <div className="space-y-1">
                            <Label className="text-[10px] font-bold">Ganhos mensais pretendidos (R$)</Label>
                            <Input 
                              type="number" 
                              value={targetIncome === '' ? '' : targetIncome} 
                              onChange={e => setTargetIncome(e.target.value === '' ? '' : Number(e.target.value))} 
                              className="h-8 text-xs h-10 lg:text-sm" 
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <Label className="text-[10px] font-bold">Horas p/ Mês</Label>
                              <Input 
                                type="number" 
                                value={workHoursMonth === '' ? '' : workHoursMonth} 
                                onChange={e => setWorkHoursMonth(e.target.value === '' ? '' : Number(e.target.value))} 
                                className="h-8 text-xs h-10 lg:text-sm" 
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[10px] font-bold">PPB Máquina</Label>
                              <Input 
                                type="number" 
                                value={machineSPM === '' ? '' : machineSPM} 
                                onChange={e => setMachineSPM(e.target.value === '' ? '' : Number(e.target.value))} 
                                className="h-8 text-xs h-10 lg:text-sm" 
                              />
                            </div>
                          </div>
                          <Button onClick={calculateValuePerThousand} className="h-10 w-full olive-btn text-xs font-bold uppercase lg:text-sm">Calcular Valor Sugerido</Button>
                        </div>
                        <p className="text-[9px] text-brand-muted italic leading-tight">O PPB (pontos por minuto) padrão é 600.</p>
                     </div>
                  ) : (
                    <Input 
                      id="valuePerThousand" 
                      type="number" 
                      step="0.01" 
                      min="0"
                      value={valuePerThousand === '' ? '' : valuePerThousand} 
                      onChange={e => {
                        const val = e.target.value === '' ? '' : Math.max(0, Number(e.target.value));
                        setValuePerThousand(val);
                        if (typeof val === 'number') {
                          saveAtelierDefaults({ valuePerThousand: val });
                        }
                      }} 
                      onFocus={e => e.target.select()}
                      className="sand-input h-14"
                    />
                  )}
                  {!showValueHelper && <p className="text-[10px] text-brand-muted font-bold uppercase">Base sugerida: R$ 2,00 por mil pontos</p>}
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="labor" className="text-xs uppercase tracking-wider font-extrabold text-brand-dark lg:text-sm">Sua Mão de Obra p/ Hora (R$)</Label>
                    <button 
                      onClick={() => setShowLaborHelper(!showLaborHelper)}
                      className="text-[10px] text-brand-caramel font-black underline uppercase"
                    >
                      Ajudar a calcular
                    </button>
                  </div>

                  {showLaborHelper ? (
                     <div className="p-4 bg-brand-sand/20 rounded-2xl space-y-4 border-2 border-brand-sand">
                        <div className="grid grid-cols-1 gap-3">
                          <p className="text-[10px] text-brand-olive font-bold uppercase">Como calcular sua hora de trabalho:</p>
                          <div className="space-y-1">
                            <Label className="text-[10px] font-bold">Salário Mensal Desejado (R$)</Label>
                            <Input 
                              type="number" 
                              value={laborTargetIncome === '' ? '' : laborTargetIncome} 
                              onChange={e => setLaborTargetIncome(e.target.value === '' ? '' : Number(e.target.value))} 
                              className="h-10 text-sm sand-input lg:text-base" 
                              placeholder="Ex: 2000"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[10px] font-bold">Horas que você trabalha por mês</Label>
                            <Input 
                              type="number" 
                              value={laborHoursMonth === '' ? '' : laborHoursMonth} 
                              onChange={e => setLaborHoursMonth(e.target.value === '' ? '' : Number(e.target.value))} 
                              className="h-10 text-sm sand-input lg:text-base" 
                              placeholder="Ex: 88 (4h por dia, 22 dias)"
                            />
                          </div>
                          <Button 
                            onClick={() => {
                              const income = typeof laborTargetIncome === 'number' ? laborTargetIncome : 1500;
                              const hours = typeof laborHoursMonth === 'number' ? laborHoursMonth : 88;
                              const newRate = Number((income / hours).toFixed(2));
                              setLaborCostPerHour(newRate);
                              setShowLaborHelper(false);
                              saveAtelierDefaults({
                                laborCostPerHour: newRate,
                                laborTargetIncome: income,
                                laborHoursMonth: hours,
                              });
                              toast.success('Mão de obra salva no padrão do seu ateliê!');
                            }} 
                            className="h-10 w-full olive-btn text-xs font-bold uppercase cursor-pointer lg:text-sm"
                          >
                            Definir Minha Hora e Salvar no Ateliê
                          </Button>
                        </div>
                     </div>
                  ) : (
                    <Input 
                      id="labor" 
                      type="number" 
                      step="0.10" 
                      min="0"
                      value={laborCostPerHour === '' ? '' : laborCostPerHour} 
                      onChange={e => {
                        const val = e.target.value === '' ? '' : Math.max(0, Number(e.target.value));
                        setLaborCostPerHour(val);
                        if (typeof val === 'number') {
                          saveAtelierDefaults({ laborCostPerHour: val });
                        }
                      }} 
                      onFocus={e => e.target.select()}
                      className="sand-input h-14"
                    />
                  )}
                  {!showLaborHelper && <p className="text-[10px] text-brand-muted font-bold uppercase tracking-tighter">Valor sugerido: R$ 25,00/h</p>}
                </div>

                {/* 3. Consumo Estimado de Linha e Bobina */}
                <div className="space-y-3 bg-stone-50 p-4 rounded-2xl border-2 border-brand-sand">
                  <div className="flex justify-between items-center">
                    <Label className="text-xs uppercase tracking-wider font-extrabold text-brand-dark flex items-center gap-1.5 lg:text-sm">
                      🧵 Linha e Bobina
                    </Label>
                    <div className="flex bg-brand-sand/40 p-0.5 rounded-lg text-[10px] font-bold">
                      <button
                        type="button"
                        onClick={() => setThreadCalculationMode('auto')}
                        className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                          threadCalculationMode === 'auto'
                            ? 'bg-brand-olive text-white shadow-xs'
                            : 'text-brand-dark hover:text-black'
                        }`}
                      >
                        Automático
                      </button>
                      <button
                        type="button"
                        onClick={() => setThreadCalculationMode('manual')}
                        className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                          threadCalculationMode === 'manual'
                            ? 'bg-brand-olive text-white shadow-xs'
                            : 'text-brand-dark hover:text-black'
                        }`}
                      >
                        Manual
                      </button>
                    </div>
                  </div>

                  {threadCalculationMode === 'auto' ? (
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[10px] text-brand-dark font-bold">
                          <span>Custo Linha p/ 1.000 pontos (R$)</span>
                          <span className="text-brand-muted">Padrão: R$ 0,08</span>
                        </div>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={threadRatePerThousand === '' ? '' : threadRatePerThousand}
                          onChange={e => {
                            const val = e.target.value === '' ? '' : Math.max(0, Number(e.target.value));
                            setThreadRatePerThousand(val);
                            if (typeof val === 'number') {
                              saveAtelierDefaults({ threadRatePerThousand: val });
                            }
                          }}
                          onFocus={e => e.target.select()}
                          className="sand-input h-10 bg-white"
                          placeholder="0.08"
                        />
                      </div>
                      <div className="text-[11px] font-bold text-brand-olive bg-white p-2.5 rounded-xl border border-brand-sand/50 flex justify-between items-center">
                        <span>Consumo estimado neste bordado:</span>
                        <strong className="text-emerald-700 font-black">
                          R$ {(((typeof points === 'number' ? points : 0) / 1000) * (typeof threadRatePerThousand === 'number' ? threadRatePerThousand : 0.08)).toFixed(2)}
                        </strong>
                      </div>
                      <p className="text-[9px] text-stone-500 italic">
                        Calcula o gasto proporcional de linha e bobina conforme o total de pontos da matriz.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold text-brand-dark">Custo Total de Linha p/ este Bordado (R$)</Label>
                        <Input
                          type="number"
                          step="0.05"
                          min="0"
                          value={manualThreadCost === '' ? '' : manualThreadCost}
                          onChange={e => setManualThreadCost(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)))}
                          onFocus={e => e.target.select()}
                          className="sand-input h-10 bg-white font-bold"
                          placeholder="Ex: 1.50"
                        />
                      </div>
                      <p className="text-[9px] text-stone-500 italic">
                        Informe manualmente quanto você estima gastar de linha e bobina nesta peça.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-6">
                {/* 4. Tempo na Máquina e Tempo de Preparação/Acabamento */}
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="timeMin" className="text-xs uppercase tracking-wider font-extrabold text-brand-dark lg:text-sm">
                        Minutos na Máquina
                      </Label>
                      <Input 
                        id="timeMin" 
                        type="number" 
                        min="0"
                        value={timeMin === '' ? '' : timeMin} 
                        onChange={e => setTimeMin(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)))} 
                        onFocus={e => e.target.select()}
                        className="sand-input h-12"
                        placeholder="Ex: 20"
                      />
                      <p className="text-[9px] text-brand-muted font-bold">Tempo bordando</p>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="prepFinishTimeMin" className="text-xs uppercase tracking-wider font-extrabold text-brand-dark lg:text-sm">
                        Preparação / Acabamento
                      </Label>
                      <Input 
                        id="prepFinishTimeMin" 
                        type="number" 
                        min="0"
                        value={prepFinishTimeMin === '' ? '' : prepFinishTimeMin} 
                        onChange={e => {
                          const val = e.target.value === '' ? '' : Math.max(0, Number(e.target.value));
                          setPrepFinishTimeMin(val);
                          if (typeof val === 'number') {
                            saveAtelierDefaults({ prepFinishTimeMin: val });
                          }
                        }} 
                        onFocus={e => e.target.select()}
                        className="sand-input h-12"
                        placeholder="Ex: 10"
                      />
                      <p className="text-[9px] text-brand-muted font-bold">Bastidor, cortes e arremate</p>
                    </div>
                  </div>
                  <div className="bg-brand-sand/20 px-3 py-1.5 rounded-xl border border-brand-sand/40 flex items-center justify-between text-[11px] font-bold text-brand-olive">
                    <span>Tempo Total da Artesã:</span>
                    <strong className="text-brand-dark font-black">
                      {(Number(timeMin) || 0) + (Number(prepFinishTimeMin) || 0)} min ({( ((Number(timeMin) || 0) + (Number(prepFinishTimeMin) || 0)) / 60 ).toFixed(1)}h)
                    </strong>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="energyCost" className="text-xs uppercase tracking-wider font-extrabold text-brand-dark lg:text-sm">Energia p/ Hora (R$)</Label>
                    <button 
                      onClick={() => setShowEnergyHelper(!showEnergyHelper)}
                      className="text-[10px] text-brand-caramel font-black underline uppercase"
                    >
                      Ajudar a calcular
                    </button>
                  </div>
                  
                  {showEnergyHelper ? (
                    <div className="p-4 bg-brand-sand/20 rounded-2xl space-y-4 border-2 border-brand-sand">
                      <p className="text-[10px] text-brand-olive font-bold uppercase">Cálculo de Energia (Custo/Hora):</p>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold">Valor da Conta (R$)</Label>
                          <Input 
                            type="number" 
                            value={totalBill === '' ? '' : totalBill} 
                            onChange={e => setTotalBill(e.target.value === '' ? '' : Number(e.target.value))} 
                            className="h-8 text-xs h-10 lg:text-sm" 
                            placeholder="Ex: 450"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold">Horas de Uso/Dia</Label>
                          <Input 
                            type="number" 
                            value={hoursPerDay === '' ? '' : hoursPerDay} 
                            onChange={e => setHoursPerDay(e.target.value === '' ? '' : Number(e.target.value))} 
                            className="h-8 text-xs h-10 lg:text-sm" 
                            placeholder="Ex: 6"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold">Dias de Uso/Mês</Label>
                          <Input 
                            type="number" 
                            value={daysPerMonth === '' ? '' : daysPerMonth} 
                            onChange={e => setDaysPerMonth(e.target.value === '' ? '' : Number(e.target.value))} 
                            className="h-8 text-xs h-10 lg:text-sm" 
                            placeholder="Ex: 22"
                          />
                        </div>
                        <div className="flex items-end">
                          <Button onClick={calculateEnergy} className="h-10 w-full olive-btn text-[10px] font-bold uppercase">CALCULAR</Button>
                        </div>
                      </div>
                      <p className="text-[9px] text-brand-muted italic leading-tight">
                        Dividimos a conta pelo total de horas trabalhadas no mês. 
                        <strong> Se faz apenas encomendas esporádicas,</strong> coloque a média de dias e horas que a máquina realmente fica ligada.
                      </p>
                    </div>
                  ) : (
                    <Input 
                      id="energyCost" 
                      type="number" 
                      step="0.01" 
                      min="0"
                      value={energyCost === '' ? '' : energyCost} 
                      onChange={e => {
                        const val = e.target.value === '' ? '' : Math.max(0, Number(e.target.value));
                        setEnergyCost(val);
                        if (typeof val === 'number') {
                          saveAtelierDefaults({ energyCost: val });
                        }
                      }} 
                      onFocus={e => e.target.select()}
                      className="sand-input h-14"
                    />
                  )}
                  {!showEnergyHelper && <p className="text-[10px] text-brand-muted font-bold uppercase">Base média: R$ 18,75/h</p>}
                </div>

                {/* Reserva para Conserto e Manutenção da Máquina de Bordar */}
                <div className="space-y-3 bg-amber-50/70 p-4 rounded-2xl border-2 border-amber-200">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="maintenanceRate" className="text-xs uppercase tracking-wider font-extrabold text-amber-950 flex items-center gap-1.5 lg:text-sm">
                      <Wrench size={14} className="text-amber-700" />
                      Reserva Conserto Máquina (R$/Hora)
                    </Label>
                    <button 
                      type="button"
                      onClick={() => setShowMaintenanceHelper(!showMaintenanceHelper)}
                      className="text-[10px] text-amber-800 hover:text-amber-950 font-black underline uppercase cursor-pointer"
                    >
                      {showMaintenanceHelper ? 'Fechar' : 'Ajudar a calcular'}
                    </button>
                  </div>

                  {showMaintenanceHelper ? (
                    <div className="p-4 bg-white/90 rounded-xl space-y-3 border border-amber-300">
                      <p className="text-[11px] text-amber-900 font-bold uppercase tracking-wider">
                        Caixinha para Conserto e Revisão da Máquina:
                      </p>
                      <p className="text-xs text-stone-700 leading-relaxed font-medium lg:text-sm">
                        Esse dinheiro é retirado do bordado para você guardar na caixinha. Quando a máquina precisar de revisão preventiva, troca de peças, agulhas ou visita técnica, o dinheiro já estará disponível sem sair do seu bolso!
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-amber-950">Gasto Anual Estimado (R$)</Label>
                          <Input 
                            type="number" 
                            value={maintenanceAnnualEstimate === '' ? '' : maintenanceAnnualEstimate} 
                            onChange={e => setMaintenanceAnnualEstimate(e.target.value === '' ? '' : Number(e.target.value))} 
                            className="h-10 text-sm sand-input bg-white lg:text-base" 
                            placeholder="Ex: 360"
                          />
                          <p className="text-[9px] text-stone-500 font-medium">Revisões, agulhas e peças (ex: R$ 360 a 600/ano)</p>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-amber-950">Horas de Máquina por Mês</Label>
                          <Input 
                            type="number" 
                            value={maintenanceHoursMonth === '' ? '' : maintenanceHoursMonth} 
                            onChange={e => setMaintenanceHoursMonth(e.target.value === '' ? '' : Number(e.target.value))} 
                            className="h-10 text-sm sand-input bg-white lg:text-base" 
                            placeholder="Ex: 10"
                          />
                          <p className="text-[9px] text-stone-500 font-medium">Média de horas que a máquina borda no mês</p>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-amber-200 flex flex-col sm:flex-row items-center justify-between gap-2">
                        <span className="text-xs font-bold text-amber-950 lg:text-sm">
                          Sugerido: <strong className="text-emerald-700 font-black">R$ {(((typeof maintenanceAnnualEstimate === 'number' ? maintenanceAnnualEstimate : 360) / (((typeof maintenanceHoursMonth === 'number' ? maintenanceHoursMonth : 10) || 1) * 12)) || 3).toFixed(2)}/h</strong>
                        </span>
                        <Button 
                          type="button"
                          onClick={calculateMaintenancePerHour} 
                          className="h-9 w-full sm:w-auto bg-amber-800 hover:bg-amber-900 text-white text-xs font-bold uppercase px-4 cursor-pointer lg:text-sm"
                        >
                          Definir Reserva de Conserto
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Input 
                      id="maintenanceRate" 
                      type="number" 
                      step="0.10" 
                      min="0"
                      value={maintenanceCostPerHour === '' ? '' : maintenanceCostPerHour} 
                      onChange={e => {
                        const val = e.target.value === '' ? '' : Math.max(0, Number(e.target.value));
                        setMaintenanceCostPerHour(val);
                        if (typeof val === 'number') {
                          saveAtelierDefaults({ maintenanceCostPerHour: val });
                        }
                      }} 
                      onFocus={e => e.target.select()}
                      className="sand-input h-14 bg-white font-bold text-brand-dark"
                      placeholder="Ex: 3.00"
                    />
                  )}
                  
                  {!showMaintenanceHelper && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-amber-900 font-bold gap-1 pt-1">
                      <span>Valor sugerido: R$ 3,00 por hora</span>
                      {timeMin && typeof timeMin === 'number' && typeof maintenanceCostPerHour === 'number' && (
                        <span className="bg-amber-200/90 text-amber-950 px-2 py-0.5 rounded-md font-black">
                          Neste bordado: +R$ {((timeMin / 60) * maintenanceCostPerHour).toFixed(2)} p/ caixinha da máquina
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* 2. Depreciação da Máquina de Bordar */}
                <div className="space-y-3 bg-stone-50 p-4 rounded-2xl border-2 border-brand-sand">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="depreciationRate" className="text-xs uppercase tracking-wider font-extrabold text-brand-dark flex items-center gap-1.5 lg:text-sm">
                      <TrendingUp size={14} className="text-brand-olive" />
                      Depreciação da Máquina (R$/Hora)
                    </Label>
                    <button 
                      type="button"
                      onClick={() => setShowDepreciationHelper(!showDepreciationHelper)}
                      className="text-[10px] text-brand-caramel hover:text-brand-dark font-black underline uppercase cursor-pointer"
                    >
                      {showDepreciationHelper ? 'Fechar' : 'Ajudar a calcular'}
                    </button>
                  </div>

                  {showDepreciationHelper ? (
                    <div className="p-4 bg-white rounded-xl space-y-3 border border-brand-sand">
                      <p className="text-[11px] text-brand-olive font-bold uppercase tracking-wider">
                        Cálculo de Depreciação (Desgaste e Renovação):
                      </p>
                      <p className="text-xs text-stone-700 leading-relaxed font-medium lg:text-sm">
                        A depreciação reserva o dinheiro do desgaste do equipamento para que você possa trocá-lo ou renová-lo no futuro sem descapitalizar seu negócio.
                      </p>
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-brand-dark">Valor da Máquina (R$)</Label>
                          <Input 
                            type="number" 
                            value={machinePurchaseValue === '' ? '' : machinePurchaseValue} 
                            onChange={e => setMachinePurchaseValue(e.target.value === '' ? '' : Number(e.target.value))} 
                            className="h-10 text-sm sand-input bg-white lg:text-base" 
                            placeholder="Ex: 6000"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-brand-dark">Valor Residual (R$)</Label>
                          <Input 
                            type="number" 
                            value={machineResidualValue === '' ? '' : machineResidualValue} 
                            onChange={e => setMachineResidualValue(e.target.value === '' ? '' : Number(e.target.value))} 
                            className="h-10 text-sm sand-input bg-white lg:text-base" 
                            placeholder="Ex: 1500"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-brand-dark">Vida Útil (Anos)</Label>
                          <Input 
                            type="number" 
                            value={machineLifespanYears === '' ? '' : machineLifespanYears} 
                            onChange={e => setMachineLifespanYears(e.target.value === '' ? '' : Number(e.target.value))} 
                            className="h-10 text-sm sand-input bg-white lg:text-base" 
                            placeholder="Ex: 5"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-brand-dark">Horas de Uso/Mês</Label>
                          <Input 
                            type="number" 
                            value={machineUsageHoursMonth === '' ? '' : machineUsageHoursMonth} 
                            onChange={e => setMachineUsageHoursMonth(e.target.value === '' ? '' : Number(e.target.value))} 
                            className="h-10 text-sm sand-input bg-white lg:text-base" 
                            placeholder="Ex: 50"
                          />
                        </div>
                      </div>
                      <div className="pt-2 border-t border-brand-sand flex flex-col sm:flex-row items-center justify-between gap-2">
                        <span className="text-xs font-bold text-brand-dark lg:text-sm">
                          Sugerido: <strong className="text-emerald-700 font-black">
                            R$ {(
                              Math.max(0, (Number(machinePurchaseValue) || 6000) - (Number(machineResidualValue) || 1500)) / 
                              Math.max(1, ((Number(machineLifespanYears) || 5) * (Number(machineUsageHoursMonth) || 50) * 12))
                            ).toFixed(2)}/h
                          </strong>
                        </span>
                        <Button 
                          type="button"
                          onClick={calculateDepreciationPerHour} 
                          className="h-9 w-full sm:w-auto olive-btn text-white text-xs font-bold uppercase px-4 cursor-pointer lg:text-sm"
                        >
                          Definir Depreciação
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Input 
                      id="depreciationRate" 
                      type="number" 
                      step="0.10" 
                      min="0"
                      value={depreciationCostPerHour === '' ? '' : depreciationCostPerHour} 
                      onChange={e => {
                        const val = e.target.value === '' ? '' : Math.max(0, Number(e.target.value));
                        setDepreciationCostPerHour(val);
                        if (typeof val === 'number') {
                          saveAtelierDefaults({ depreciationCostPerHour: val });
                        }
                      }} 
                      onFocus={e => e.target.select()}
                      className="sand-input h-14 bg-white font-bold text-brand-dark"
                      placeholder="Ex: 1.50"
                    />
                  )}
                  
                  {!showDepreciationHelper && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-brand-dark font-bold gap-1 pt-1">
                      <span>Valor sugerido: R$ 1,50 por hora</span>
                      {timeMin && typeof timeMin === 'number' && typeof depreciationCostPerHour === 'number' && (
                        <span className="bg-brand-sand/40 text-brand-dark px-2 py-0.5 rounded-md font-black">
                          Neste bordado: +R$ {((timeMin / 60) * depreciationCostPerHour).toFixed(2)} p/ depreciação
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Materiais do Bordado */}
          <Card className="artisanal-card overflow-hidden">
            <Tabs defaultValue="fabrics" className="w-full">
              <CardHeader className="p-0 border-b border-brand-sand/50">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-6 gap-4">
                  <div>
                    <CardTitle className="text-brand-olive font-serif text-2xl">Materiais do Bordado</CardTitle>
                    <p className="text-xs text-brand-dark/80 font-bold mt-1 lg:text-sm">
                      Foco 100% no bordado: apenas o tecido base e a entretela necessários para o projeto.
                    </p>
                  </div>
                  <TabsList className="bg-brand-beige border-2 border-brand-sand p-1 h-auto">
                    <TabsTrigger value="fabrics" className="data-[state=active]:bg-brand-olive data-[state=active]:text-white uppercase text-xs font-bold tracking-widest py-2 px-4 lg:text-sm">
                      🧵 Tecidos
                    </TabsTrigger>
                    <TabsTrigger value="interlining" className="data-[state=active]:bg-brand-olive data-[state=active]:text-white uppercase text-xs font-bold tracking-widest py-2 px-4 lg:text-sm">
                      ✂️ Entretela
                    </TabsTrigger>
                    <TabsTrigger value="materials" className="data-[state=active]:bg-brand-olive data-[state=active]:text-white uppercase text-xs font-bold tracking-widest py-2 px-4 lg:text-sm">
                      Outros (Opcional)
                    </TabsTrigger>
                  </TabsList>
                </div>
              </CardHeader>
              <CardContent className="bg-white/50 pt-6">
                <TabsContent value="fabrics" className="space-y-4 py-4 mt-0">
                  <div className="bg-brand-sand/10 p-5 rounded-3xl border-2 border-brand-sand/50 mb-6">
                    <p className="text-xs font-black text-brand-olive uppercase tracking-widest mb-4 flex items-center gap-2 lg:text-sm">
                      <CalcIcon size={14} /> Calcular por Tamanho do Corte / Bastidor
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                      <div className="space-y-1 col-span-2 md:col-span-1">
                        <Label className="text-[10px] font-bold">Tipo / Tecido</Label>
                        <Input 
                          placeholder="Ex: Tricoline"
                          value={fabricNameInput} 
                          onChange={e => setFabricNameInput(e.target.value)} 
                          className="h-10 text-sm sand-input lg:text-base" 
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold">Altura (cm)</Label>
                        <Input 
                          type="number" 
                          value={fabricCutHeight} 
                          onChange={e => setFabricCutHeight(Number(e.target.value))} 
                          className="h-10 text-sm sand-input lg:text-base" 
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold">Largura (cm)</Label>
                        <Input 
                          type="number" 
                          value={fabricCutWidth} 
                          onChange={e => setFabricCutWidth(Number(e.target.value))} 
                          className="h-10 text-sm sand-input lg:text-base" 
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold">Preço Metro (R$)</Label>
                        <Input 
                          type="number" 
                          step="0.01" 
                          value={fabricPricePerMeter} 
                          onChange={e => setFabricPricePerMeter(Number(e.target.value))} 
                          className="h-10 text-sm sand-input lg:text-base" 
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold">Largura Rolo (cm)</Label>
                        <Input 
                          type="number" 
                          value={fabricRollWidth} 
                          onChange={e => setFabricRollWidth(Number(e.target.value))} 
                          className="h-10 text-sm sand-input lg:text-base" 
                        />
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-brand-sand/30 space-y-3">
                      <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-brand-sand/50 shadow-inner">
                        <span className="text-xs font-bold text-brand-olive uppercase tracking-wider lg:text-sm">Custo Estimado do Corte:</span>
                        <span className="text-lg font-black text-[#2E7D32]">R$ {((fabricCutHeight * fabricCutWidth) * (fabricPricePerMeter / (100 * fabricRollWidth))).toFixed(2)}</span>
                      </div>
                      <Button 
                        onClick={calculateFabricCost} 
                        className="w-full h-12 bg-[#2E7D32] hover:bg-[#1B5E20] text-white rounded-xl font-black uppercase tracking-wider shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
                      >
                        <Plus size={18} /> Adicionar Corte de Tecido ao Orçamento
                      </Button>
                    </div>
                  </div>

                  {fabrics.map((item) => (
                    <div key={item.id} className="flex gap-3 items-end bg-white p-3 rounded-2xl border border-brand-sand/50 shadow-sm">
                      <div className="flex-1 space-y-1">
                        <Label className="text-[10px] uppercase tracking-wider font-bold text-brand-muted">Nome do Tecido</Label>
                        <Input className="h-10 text-xs bg-brand-beige/20 lg:text-sm" value={item.name} onChange={e => updateMaterial('fabric', item.id, 'name', e.target.value)} />
                      </div>
                      <div className="w-24 space-y-1">
                        <Label className="text-[10px] uppercase tracking-wider font-bold text-brand-muted">Custo (R$)</Label>
                        <Input className="h-10 text-xs bg-brand-beige/20 lg:text-sm" type="number" step="0.01" value={item.cost} onChange={e => updateMaterial('fabric', item.id, 'cost', Number(e.target.value))} />
                      </div>
                      <div className="w-16 space-y-1">
                        <Label className="text-[10px] uppercase tracking-wider font-bold text-brand-muted">Qtd</Label>
                        <Input className="h-10 text-xs bg-brand-beige/20 lg:text-sm" type="number" value={item.quantity} onChange={e => updateMaterial('fabric', item.id, 'quantity', Number(e.target.value))} />
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => removeMaterial('fabric', item.id)} className="text-destructive h-10 w-10">
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  ))}
                  <Button variant="outline" onClick={() => addMaterial('fabric')} className="w-full border-dashed border-brand-caramel text-brand-caramel hover:bg-brand-caramel/5 rounded-xl h-12 font-bold text-xs uppercase tracking-wide lg:text-sm">
                    <Plus size={16} className="mr-2" /> Adicionar Tecido ou Peça Pronta (ex: Toalha, Body, Fralda)
                  </Button>
                </TabsContent>

                <TabsContent value="interlining" className="space-y-4 py-4 mt-0">
                  <div className="bg-brand-sand/10 p-5 rounded-3xl border-2 border-brand-sand/50 mb-6">
                    <p className="text-xs font-black text-brand-olive uppercase tracking-widest mb-4 flex items-center gap-2 lg:text-sm">
                      <CalcIcon size={14} /> Calcular por Tamanho do Bastidor
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold">Altura Bastidor (cm)</Label>
                        <Input type="number" value={hoopHeight} onChange={e => setHoopHeight(Number(e.target.value))} className="h-10 text-sm sand-input lg:text-base" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold">Largura Bastidor (cm)</Label>
                        <Input type="number" value={hoopWidth} onChange={e => setHoopWidth(Number(e.target.value))} className="h-10 text-sm sand-input lg:text-base" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold">Preço do Metro (R$)</Label>
                        <Input type="number" value={interliningPricePerMeter} onChange={e => setInterliningPricePerMeter(Number(e.target.value))} className="h-10 text-sm sand-input lg:text-base" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold">Largura do Rolo (cm)</Label>
                        <Input type="number" value={interliningRollWidth} onChange={e => setInterliningRollWidth(Number(e.target.value))} className="h-10 text-sm sand-input lg:text-base" />
                      </div>
                    </div>
                    <Button 
                      onClick={calculateInterliningCost} 
                      className="w-full mt-4 h-12 bg-[#2E7D32] hover:bg-[#1B5E20] text-white rounded-xl font-black uppercase tracking-wider shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
                    >
                      <Plus size={18} /> Adicionar Corte de Entretela ao Orçamento
                    </Button>
                  </div>

                  <div className="flex flex-col gap-3">
                    <Label className="text-[10px] uppercase font-black tracking-widest text-brand-muted px-2">Cortes de Entretela Adicionados</Label>
                    {interlinings.map((item) => (
                      <div key={item.id} className="flex gap-3 items-end bg-white p-3 rounded-2xl border border-brand-sand/50 shadow-sm">
                        <div className="flex-1 space-y-1">
                          <Label className="text-[10px] uppercase tracking-wider font-bold text-brand-muted">Entretela</Label>
                          <Input className="h-10 text-xs bg-brand-beige/20 lg:text-sm" value={item.name} onChange={e => updateMaterial('interlining', item.id, 'name', e.target.value)} />
                        </div>
                        <div className="w-24 space-y-1">
                          <Label className="text-[10px] uppercase tracking-wider font-bold text-brand-muted">Custo (R$)</Label>
                          <Input className="h-10 text-xs bg-brand-beige/20 lg:text-sm" type="number" step="0.01" value={item.cost} onChange={e => updateMaterial('interlining', item.id, 'cost', Number(e.target.value))} />
                        </div>
                        <div className="w-16 space-y-1">
                          <Label className="text-[10px] uppercase tracking-wider font-bold text-brand-muted">Qtd</Label>
                          <Input className="h-10 text-xs bg-brand-beige/20 lg:text-sm" type="number" value={item.quantity} onChange={e => updateMaterial('interlining', item.id, 'quantity', Number(e.target.value))} />
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => removeMaterial('interlining', item.id)} className="text-destructive h-10 w-10">
                          <Trash2 size={16} />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <Button variant="outline" onClick={() => addMaterial('interlining')} className="w-full border-dashed border-brand-caramel text-brand-caramel hover:bg-brand-caramel/5 rounded-xl h-12 font-bold text-xs uppercase tracking-wide lg:text-sm">
                    <Plus size={16} className="mr-2" /> Adicionar Entretela Manualmente
                  </Button>
                </TabsContent>

                <TabsContent value="materials" className="space-y-4 py-4 mt-0">
                  <div className="bg-brand-sand/15 p-4 rounded-2xl border border-brand-sand/50 mb-2">
                    <p className="text-xs text-brand-dark font-medium leading-relaxed lg:text-sm">
                      <strong>Insumos adicionais opcionais:</strong> utilize somente se você for usar algum material extra no bordado (como plástico hidrossolúvel para toalhas felpudas ou termocolante). Se o seu foco for apenas o bordado tradicional, basta preencher <strong>Tecidos</strong> e <strong>Entretela</strong>.
                    </p>
                  </div>
                  {materials.map((item) => (
                    <div key={item.id} className="flex gap-3 items-end bg-white p-3 rounded-2xl border border-brand-sand/50 shadow-sm">
                      <div className="flex-1 space-y-1">
                        <Label className="text-[10px] uppercase tracking-wider font-bold text-brand-muted">Insumo Extra</Label>
                        <Input className="h-10 text-xs bg-brand-beige/20 lg:text-sm" placeholder="Ex: Plástico hidrossolúvel" value={item.name} onChange={e => updateMaterial('material', item.id, 'name', e.target.value)} />
                      </div>
                      <div className="w-24 space-y-1">
                        <Label className="text-[10px] uppercase tracking-wider font-bold text-brand-muted">Custo (R$)</Label>
                        <Input className="h-10 text-xs bg-brand-beige/20 lg:text-sm" type="number" step="0.01" value={item.cost} onChange={e => updateMaterial('material', item.id, 'cost', Number(e.target.value))} />
                      </div>
                      <div className="w-16 space-y-1">
                        <Label className="text-[10px] uppercase tracking-wider font-bold text-brand-muted">Qtd</Label>
                        <Input className="h-10 text-xs bg-brand-beige/20 lg:text-sm" type="number" value={item.quantity} onChange={e => updateMaterial('material', item.id, 'quantity', Number(e.target.value))} />
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => removeMaterial('material', item.id)} className="text-destructive h-10 w-10">
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  ))}
                  <Button variant="outline" onClick={() => addMaterial('material')} className="w-full border-dashed border-brand-caramel text-brand-caramel hover:bg-brand-caramel/5 rounded-xl h-12 font-bold text-xs uppercase tracking-wide lg:text-sm">
                    <Plus size={16} className="mr-2" /> Adicionar Insumo Opcional
                  </Button>
                </TabsContent>
              </CardContent>
            </Tabs>
          </Card>

          {/* Margem de Lucro, Taxas e Estratégia de Precificação */}
          <Card className="artisanal-card">
            <CardHeader className="pb-2 border-b border-brand-sand/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <CardTitle className="text-brand-olive font-serif text-xl">Precificação, Taxas e Margem de Lucro</CardTitle>
                <span className="text-xs font-bold text-brand-dark bg-brand-sand/40 px-3 py-1 rounded-full border border-brand-sand/60 lg:text-sm">
                  {pricingStrategy === 'margin' ? '📊 Margem Real sobre a Venda' : '🏷️ Markup sobre o Custo'}
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              {/* Estratégia: Markup vs Margem Real */}
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-wider font-extrabold text-brand-dark block lg:text-sm">
                  Estratégia de Cálculo do Preço
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPricingStrategy('markup')}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      pricingStrategy === 'markup'
                        ? 'bg-brand-olive/10 border-brand-olive shadow-xs'
                        : 'bg-white border-brand-sand/60 hover:bg-brand-sand/15'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-black uppercase text-brand-olive lg:text-sm">🏷️ Acréscimo sobre o Custo (Markup)</span>
                      {pricingStrategy === 'markup' && <Check size={16} className="text-brand-olive" />}
                    </div>
                    <p className="text-[11px] text-stone-600 leading-tight">
                      Mais simples: soma seus custos de produção e acrescenta a porcentagem de lucro em cima deles.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPricingStrategy('margin')}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      pricingStrategy === 'margin'
                        ? 'bg-brand-olive/10 border-brand-olive shadow-xs'
                        : 'bg-white border-brand-sand/60 hover:bg-brand-sand/15'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-black uppercase text-brand-olive lg:text-sm">📊 Margem de Lucro Real (% da Venda)</span>
                      {pricingStrategy === 'margin' && <Check size={16} className="text-brand-olive" />}
                    </div>
                    <p className="text-[11px] text-stone-600 leading-tight">
                      Margem líquida comercial: garante que exatamente {profitPercent}% do valor que o cliente paga seja o seu lucro líquido.
                    </p>
                  </button>
                </div>
              </div>

              {/* Porcentagem de Lucro */}
              <div className="space-y-3 bg-stone-50 p-4 rounded-2xl border border-brand-sand/60">
                <div className="flex justify-between items-center">
                  <Label htmlFor="profit" className="text-xs uppercase tracking-wider font-extrabold text-brand-dark flex items-center gap-1.5 lg:text-sm">
                    <Percent size={14} className="text-brand-caramel" />
                    {pricingStrategy === 'margin' ? 'Margem de Lucro Desejada (% sobre a Venda)' : 'Porcentagem de Acréscimo de Lucro (%)'}
                  </Label>
                  <span className="font-black text-brand-olive text-lg">{profitPercent}%</span>
                </div>
                <div className="flex items-center gap-6">
                  <Input 
                    id="profit" 
                    type="number" 
                    value={profitPercent} 
                    onChange={e => setProfitPercent(Math.max(0, Number(e.target.value) || 0))} 
                    className="sand-input w-24 bg-white font-bold text-center"
                  />
                  <input 
                    type="range" 
                    min="0"
                    max="100"
                    value={profitPercent}
                    onChange={e => setProfitPercent(Number(e.target.value))}
                    className="flex-1 h-2 bg-brand-sand rounded-lg appearance-none cursor-pointer accent-brand-caramel"
                  />
                </div>
              </div>

              {/* 7. Taxas de Pagamento e Outras Despesas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-brand-sand/40">
                <div className="space-y-2">
                  <Label htmlFor="paymentFee" className="text-xs uppercase tracking-wider font-extrabold text-brand-dark flex items-center gap-1.5 lg:text-sm">
                    <DollarSign size={14} className="text-brand-caramel" />
                    Taxa da Maquininha / Pagamento (%)
                  </Label>
                  <Input 
                    id="paymentFee" 
                    type="number" 
                    step="0.1" 
                    value={paymentFeePercent === '' ? '' : paymentFeePercent} 
                    onChange={e => setPaymentFeePercent(e.target.value === '' ? '' : Number(e.target.value))} 
                    className="sand-input"
                    placeholder="Ex: 3.5% ou 0"
                  />
                  <p className="text-[10px] text-brand-muted font-bold">
                    Taxa de cartão de crédito/débito ou link de pagamento.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="salesExpenses" className="text-xs uppercase tracking-wider font-extrabold text-brand-dark flex items-center gap-1.5 lg:text-sm">
                    <Package size={14} className="text-brand-caramel" />
                    Embalagem e Despesas de Venda (R$/Peça)
                  </Label>
                  <Input 
                    id="salesExpenses" 
                    type="number" 
                    step="0.10" 
                    value={otherSalesExpenses === '' ? '' : otherSalesExpenses} 
                    onChange={e => setOtherSalesExpenses(e.target.value === '' ? '' : Number(e.target.value))} 
                    className="sand-input"
                    placeholder="Ex: 2.50 ou 0"
                  />
                  <p className="text-[10px] text-brand-muted font-bold">
                    Caixa, sacola, papel seda, fitas, cheirinho, brinde.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Mídias e Logotipo */}
          <Card className="artisanal-card">
            <CardHeader className="pb-2 border-b border-brand-sand/50">
              <CardTitle className="text-brand-olive font-serif text-xl">Mídias e Identidade</CardTitle>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-8 pt-6">
              <div className="space-y-4">
                <Label className="text-xs uppercase tracking-wider font-extrabold text-brand-dark lg:text-sm">Foto da Peça/Matriz</Label>
                <div className="flex flex-col items-center gap-4">
                   {productImage ? (
                     <div className="relative group w-full min-h-[220px] md:min-h-[280px] aspect-video rounded-2xl overflow-hidden border-2 border-brand-sand">
                       <img src={productImage} className="w-full h-full object-cover" alt="Product" />
                       <Button 
                         variant="destructive" 
                         size="icon" 
                         onClick={() => setProductImage('')} 
                         className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                       >
                         <Trash2 size={16} />
                       </Button>
                     </div>
                   ) : (
                     <label className="flex flex-col items-center justify-center w-full min-h-[220px] md:min-h-[280px] aspect-video border-2 border-dashed border-brand-sand rounded-2xl cursor-pointer hover:bg-brand-sand/10 transition-colors">
                       <Plus className="text-brand-caramel mb-2" />
                       <span className="text-xs font-bold text-brand-muted lg:text-sm">Enviar Foto da Peça</span>
                       <input type="file" className="hidden" accept="image/*" onChange={e => handleImageUpload(e, setProductImage)} />
                     </label>
                   )}
                </div>
              </div>
              <div className="space-y-4">
                <Label className="text-xs uppercase tracking-wider font-extrabold text-brand-dark lg:text-sm">Logo do Cliente (Para Relatórios)</Label>
                <div className="flex flex-col items-center gap-4">
                   {clientLogo ? (
                     <div className="relative group w-full min-h-[220px] md:min-h-[280px] aspect-video rounded-2xl overflow-hidden border-2 border-brand-sand bg-white flex items-center justify-center p-4">
                       <img src={clientLogo} className="max-w-full max-h-full object-contain" alt="Client Logo" />
                       <Button 
                         variant="destructive" 
                         size="icon" 
                         onClick={() => setClientLogo('')} 
                         className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                       >
                         <Trash2 size={16} />
                       </Button>
                     </div>
                   ) : (
                     <label className="flex flex-col items-center justify-center w-full min-h-[220px] md:min-h-[280px] aspect-video border-2 border-dashed border-brand-sand rounded-2xl cursor-pointer hover:bg-brand-sand/10 transition-colors">
                       <Plus className="text-brand-caramel mb-2" />
                       <span className="text-xs font-bold text-brand-muted lg:text-sm">Enviar Logo do Cliente</span>
                       <input type="file" className="hidden" accept="image/*" onChange={e => handleImageUpload(e, setClientLogo)} />
                     </label>
                   )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Button 
            onClick={calculate} 
            className="w-full olive-btn h-14 text-lg font-bold shadow-lg"
          >
            <CalcIcon className="mr-2" /> Calcular Orçamento
          </Button>
        </div>
      </div>

      {/* Resultados - Modal-like Overlay */}
      <AnimatePresence>
        {showResult && results && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white rounded-[2.5rem] w-full max-w-lg overflow-hidden shadow-2xl my-8 border border-brand-sand"
            >
              <div id="result-area" className="p-10 bg-[#F9F7F2] font-sans">
                <div className="flex items-center justify-between mb-8 pb-6 border-b-2 border-brand-sand">
                  <div className="flex items-center gap-4">
                    {clientLogo && <img src={clientLogo} className="w-20 h-20 md:w-24 md:h-24 object-contain shadow-xs rounded-xl" alt="Logo" />}
                    <div>
                      <h2 className="text-xl font-bold text-brand-olive font-serif">Relatório</h2>
                      <p className="text-brand-caramel uppercase text-[8px] tracking-[0.2em] font-black">Precifique Bordado</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase font-black text-brand-dark tracking-widest">{new Date().toLocaleDateString()}</p>
                    <p className="text-base font-serif text-brand-olive italic font-bold max-w-[150px] truncate">{projectName || 'Projeto'}</p>
                  </div>
                </div>

                <div className="mb-8 text-center">
                   {productImage && (
                     <div className="w-full max-h-72 md:max-h-80 rounded-3xl overflow-hidden border-2 border-brand-sand mb-4 mx-auto flex items-center justify-center bg-white p-2">
                        <img src={productImage} className="max-w-full max-h-full object-contain" alt="Product View" />
                     </div>
                   )}
                </div>

                {/* Tag de Encomenda / Fornecimento */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4 bg-brand-sand/30 p-2.5 rounded-xl border border-brand-sand/60 text-xs font-bold text-brand-dark lg:text-sm">
                  <span>
                    {results.quantity > 1 ? `📦 Lote com ${results.quantity} peças iguais` : 'Peça individual única'}
                  </span>
                  <span className="text-[11px] font-black text-brand-olive bg-white px-2 py-0.5 rounded-md border border-brand-sand">
                    {results.pieceProvidedBy === 'client' ? 'Peça do Cliente (Tecido R$ 0)' : 'Peça da Artesã'}
                  </span>
                </div>

                <div className="space-y-3 mb-8">
                  {/* Custo Pontos da Matriz */}
                  <div className="flex justify-between items-center py-2 border-b border-brand-sand/40">
                    <span className="text-brand-dark/70 text-xs uppercase tracking-wider font-bold lg:text-sm">Custo Pontos da Matriz</span>
                    <span className="text-base font-bold text-brand-dark">R$ {Number(results.custoBordado || 0).toFixed(2)}</span>
                  </div>

                  {/* Mão de Obra do Artesão (tempo de máquina + preparação/acabamento) */}
                  <div className="flex justify-between items-center py-2 border-b border-brand-sand/40">
                    <div className="flex flex-col text-left">
                      <span className="text-brand-dark/70 text-xs uppercase tracking-wider font-bold lg:text-sm">Mão de Obra do Artesão</span>
                      <span className="text-[10px] text-brand-muted">
                        ({results.tempoTotalMin || 0} min: {results.tempoMaquinaMin || 0} min máquina + {results.tempoPrepMin || 0} min preparação/acabamento)
                      </span>
                    </div>
                    <span className="text-base font-bold text-brand-dark">R$ {Number(results.custoLabor || 0).toFixed(2)}</span>
                  </div>

                  {/* Energia Elétrica SEPARADA */}
                  <div className="flex justify-between items-center py-2 border-b border-brand-sand/40">
                    <div className="flex flex-col text-left">
                      <span className="text-brand-dark/70 text-xs uppercase tracking-wider font-bold lg:text-sm">Energia Elétrica</span>
                      <span className="text-[10px] text-brand-muted">
                        ({results.tempoMaquinaMin || 0} min na máquina)
                      </span>
                    </div>
                    <span className="text-base font-bold text-brand-dark">R$ {Number(results.custoEnergia || 0).toFixed(2)}</span>
                  </div>

                  {/* Linha e Bobina SEPARADA */}
                  <div className="flex justify-between items-center py-2 border-b border-brand-sand/40">
                    <div className="flex flex-col text-left">
                      <span className="text-brand-dark/70 text-xs uppercase tracking-wider font-bold lg:text-sm">Consumo de Linha e Bobina</span>
                      <span className="text-[10px] text-brand-muted">
                        {threadCalculationMode === 'auto' ? `(Base de ${((points || 0)/1000).toFixed(1)}k pontos)` : '(Custo manual informado)'}
                      </span>
                    </div>
                    <span className="text-base font-bold text-brand-dark">R$ {Number(results.custoLinha || 0).toFixed(2)}</span>
                  </div>

                  {/* Destaque da Reserva de Manutenção e Conserto */}
                  <div className="flex justify-between items-center py-2.5 px-3 bg-amber-500/10 rounded-xl border border-amber-500/30">
                    <div className="flex flex-col text-left">
                      <span className="text-amber-950 text-xs uppercase tracking-wider font-black flex items-center gap-1.5 lg:text-sm">
                        <Wrench size={14} className="text-amber-700" /> Reserva Conserto da Máquina
                      </span>
                      <span className="text-[10px] text-amber-800 font-semibold">(Guardado p/ revisão e conserto)</span>
                    </div>
                    <span className="text-lg font-black text-amber-950">
                      R$ {Number(results.custoManutencao || 0).toFixed(2)}
                    </span>
                  </div>

                  {/* Depreciação da Máquina de Bordar */}
                  <div className="flex justify-between items-center py-2 border-b border-brand-sand/40">
                    <div className="flex flex-col text-left">
                      <span className="text-brand-dark/70 text-xs uppercase tracking-wider font-bold flex items-center gap-1 lg:text-sm">
                        <TrendingUp size={13} className="text-brand-olive" /> Depreciação da Máquina
                      </span>
                      <span className="text-[10px] text-brand-muted">
                        (Desgaste e reserva para renovar o equipamento)
                      </span>
                    </div>
                    <span className="text-base font-bold text-brand-dark">
                      R$ {Number(results.custoDepreciacao || 0).toFixed(2)}
                    </span>
                  </div>

                  {/* Custo de Matriz (se houver) */}
                  {results.custoMatrizTotal !== undefined && results.custoMatrizTotal > 0 && (
                    <div className="flex justify-between items-center py-2 border-b border-brand-sand/40">
                      <div className="flex flex-col text-left">
                        <span className="text-brand-dark/70 text-xs uppercase tracking-wider font-bold lg:text-sm">Matriz do Bordado</span>
                        {results.quantity > 1 && (
                          <span className="text-[10px] text-brand-muted">
                            (R$ {results.custoMatrizTotal.toFixed(2)} total rateado entre {results.quantity} peças)
                          </span>
                        )}
                      </div>
                      <span className="text-base font-bold text-brand-dark">
                        R$ {Number(results.custoMatrizUnitario || 0).toFixed(2)} {results.quantity > 1 ? '/un' : ''}
                      </span>
                    </div>
                  )}

                  {/* Tecidos e Entretela */}
                  <div className="flex justify-between items-center py-2 border-b border-brand-sand/40">
                    <div className="flex flex-col text-left">
                      <span className="text-brand-dark/70 text-xs uppercase tracking-wider font-bold lg:text-sm">Tecido e Entretela</span>
                      {results.pieceProvidedBy === 'client' ? (
                        <span className="text-[10px] text-emerald-800 font-bold">
                          Peça do cliente (Tecido R$ 0,00 | Entretela: R$ {Number(results.custoEntretelas || 0).toFixed(2)})
                        </span>
                      ) : (
                        (results.custoTecidos !== undefined || results.custoEntretelas !== undefined) && (
                          <span className="text-[10px] text-brand-muted">
                            (Tecido: R$ {Number(results.custoTecidos || 0).toFixed(2)} | Entretela: R$ {Number(results.custoEntretelas || 0).toFixed(2)})
                          </span>
                        )
                      )}
                    </div>
                    <span className="text-base font-bold text-brand-dark">
                      R$ {(Number(results.custoTecidos || 0) + Number(results.custoEntretelas || 0) + Number(results.custoOutros || 0)).toFixed(2)}
                    </span>
                  </div>

                  {/* Taxas de Pagamento e Despesas de Venda (se houver) */}
                  {((results.taxaPagamentoValor || 0) > 0 || (results.outrasDespesasValor || 0) > 0) && (
                    <div className="flex justify-between items-center py-2 border-b border-brand-sand/40">
                      <div className="flex flex-col text-left">
                        <span className="text-brand-dark/70 text-xs uppercase tracking-wider font-bold lg:text-sm">Taxas e Embalagem</span>
                        <span className="text-[10px] text-brand-muted">
                          (Taxa: R$ {(results.taxaPagamentoValor || 0).toFixed(2)} | Despesas: R$ {(results.outrasDespesasValor || 0).toFixed(2)})
                        </span>
                      </div>
                      <span className="text-base font-bold text-brand-dark">
                        R$ {((results.taxaPagamentoValor || 0) + (results.outrasDespesasValor || 0)).toFixed(2)}
                      </span>
                    </div>
                  )}

                  {/* Aviso explicativo da Caixinha da Máquina */}
                  <div className="p-3 bg-amber-100/70 rounded-2xl border border-amber-300 flex items-start gap-2.5 text-left">
                    <div className="p-1.5 bg-amber-200 text-amber-900 rounded-lg mt-0.5 shrink-0">
                      <Wrench size={14} />
                    </div>
                    <div>
                      <p className="text-[11px] font-black text-amber-950 uppercase tracking-wide">
                        Caixinha da Máquina: R$ {Number(results.custoManutencao || 0).toFixed(2)}
                      </p>
                      <p className="text-[11px] text-amber-900 leading-snug">
                        Esse valor é retirado do bordado para pagar revisões e consertos futuros sem sair do seu bolso!
                      </p>
                    </div>
                  </div>

                  {/* Custos e Lucro com suporte a Lote / Peça Unitária */}
                  {results.quantity > 1 ? (
                    <div className="bg-brand-sand/20 p-4 rounded-2xl border border-brand-sand/60 space-y-2 mt-4">
                      <div className="flex justify-between items-center text-xs font-bold text-brand-dark lg:text-sm">
                        <span>Custo Unitário (1 peça):</span>
                        <span className="font-black text-sm lg:text-base">R$ {results.unitCost.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm font-black text-brand-dark pt-1 border-t border-brand-sand/50 lg:text-base">
                        <span>Custo Total do Lote ({results.quantity} peças):</span>
                        <span className="text-lg text-brand-dark">R$ {results.totalCost.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm font-black text-brand-caramel pt-1 border-t border-brand-sand/50 lg:text-base">
                        <span>Lucro Total ({profitPercent}% {results.pricingStrategy === 'margin' ? 'Margem Real' : 'Markup'}):</span>
                        <span className="text-lg">R$ {results.profit.toFixed(2)}</span>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between items-center py-3 border-b-2 border-brand-sand/70">
                        <span className="text-brand-dark text-base uppercase tracking-wider font-black">Custo Total de Produção</span>
                        <span className="text-2xl font-black text-brand-dark">R$ {results.totalCost.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center py-3 border-b-2 border-brand-sand/70">
                        <span className="text-brand-dark text-base uppercase tracking-wider font-black">
                          Lucro ({profitPercent}% {results.pricingStrategy === 'margin' ? 'Margem Real' : 'Markup'})
                        </span>
                        <span className="text-brand-caramel text-2xl font-black">R$ {results.profit.toFixed(2)}</span>
                      </div>
                    </>
                  )}
                  
                  {/* Sugestão de Venda */}
                  <div className="text-center pt-6 bg-brand-olive/5 p-4 rounded-[2rem] border-2 border-brand-olive/20 shadow-inner mt-4">
                    {results.quantity > 1 ? (
                      <>
                        <span className="text-brand-olive text-[10px] uppercase tracking-[0.2em] font-black mb-1 block">Sugestão Unitária</span>
                        <div className="text-3xl font-black text-brand-olive font-sans leading-none drop-shadow-sm mb-3">
                          R$ {results.unitPrice.toFixed(2)} <span className="text-sm font-bold text-stone-600 lg:text-base">/ peça</span>
                        </div>
                        <div className="pt-2 border-t border-brand-olive/20">
                          <span className="text-brand-dark text-[10px] uppercase tracking-wider font-black block">Valor Total do Lote ({results.quantity} un)</span>
                          <div className="text-4xl font-black text-[#2E7D32] font-sans leading-tight">
                            R$ {results.finalPrice.toFixed(2)}
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="text-brand-olive text-[10px] uppercase tracking-[0.2em] font-black mb-1 block">Sugestão de Venda</span>
                        <div className="text-5xl font-black text-brand-olive font-sans leading-none drop-shadow-sm">R$ {results.finalPrice.toFixed(2)}</div>
                      </>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 mt-6">
                    <div className="p-3 bg-white rounded-2xl border border-brand-sand flex flex-col items-center shadow-sm">
                      <p className="text-[9px] text-brand-dark uppercase font-black tracking-widest mb-1">Total de Pontos</p>
                      <p className="font-sans text-brand-olive text-lg font-bold text-center">
                        {(points || 0).toLocaleString()} {results.quantity > 1 ? `(${((points || 0) * results.quantity).toLocaleString()} lote)` : ''}
                      </p>
                    </div>
                    <div className="p-3 bg-white rounded-2xl border border-brand-sand flex flex-col items-center shadow-sm">
                      <p className="text-[9px] text-brand-dark uppercase font-black tracking-widest mb-1">Tempo Total Artesã</p>
                      <p className="font-sans text-brand-olive text-lg font-bold text-center">
                        {results.tempoTotalMin || 0} min {results.quantity > 1 ? `(${((results.tempoTotalMin || 0) * results.quantity)} min lote)` : ''}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-8 border-t-2 border-brand-sand text-center">
                  <p className="text-base text-brand-dark font-black uppercase tracking-widest leading-relaxed">
                    Artesanato feito com alma, <br/>precificado com inteligência.
                  </p>
                </div>
              </div>

              <div className="bg-brand-sand/30 p-6 grid grid-cols-2 gap-3">
                <Button variant="outline" onClick={() => {
                  setShowResult(false);
                  setSaving(false);
                }} className="rounded-xl border-brand-muted/30 h-14 uppercase font-bold text-xs lg:text-sm">
                   <ArrowLeft size={16} className="mr-2" /> Voltar
                </Button>
                <Button onClick={handleSave} disabled={saving} className="olive-btn h-14 flex items-center justify-center p-0 font-bold uppercase text-xs lg:text-sm">
                  {saving ? 'Gravando...' : <><Save size={20} className="mr-2" /> Salvar</>}
                </Button>
                <Button variant="outline" onClick={() => exportPDF('client')} className="rounded-xl border-2 border-brand-caramel text-brand-caramel hover:bg-brand-caramel/5 h-14 flex items-center justify-center gap-2 font-bold uppercase text-[10px]">
                   <Share2 size={16} /> CLIENTE (PDF)
                </Button>
                <Button variant="outline" onClick={() => exportPDF('tech')} className="rounded-xl border-brand-muted/30 h-14 flex items-center justify-center gap-2 font-bold uppercase text-[10px]">
                   <Download size={16} /> FICHA (PDF)
                </Button>
                <Button variant="outline" onClick={() => exportPDF('receipt')} className="rounded-xl border-brand-muted/30 h-14 col-span-2 flex items-center justify-center gap-2 font-bold uppercase text-[10px]">
                   <Download size={16} /> DOWNLOAD RECIBO (PDF)
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="max-w-4xl mx-auto px-4 py-12 border-t-2 border-brand-sand/50 text-center md:max-w-5xl lg:max-w-6xl">
        <p className="text-brand-olive font-cursive text-2xl">
          Feito por Diane Artes &copy; 2026
        </p>
      </footer>

      <ManualModal
        isOpen={showManualModal}
        onClose={() => setShowManualModal(false)}
      />
    </div>
  );
}
