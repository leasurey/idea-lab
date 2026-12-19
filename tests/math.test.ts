import { describe, expect, it } from 'vitest';
import { compileExpression, evaluateAst, extractVariables, parseExpression, ExpressionError } from '../src/core/math/expression';
import { astToString, compileDerivatives, differentiate, numericDerivative, nthDerivative, probeLimit, sampleFunction, simplify, substitute } from '../src/core/math/calculus';
import {
  analyzeSequence,
  bifurcationPoints,
  detectPeriod,
  factorial,
  factorialTrace,
  fibonacciComparison,
  fibonacciValue,
  hanoiMoves,
  lyapunovExponent,
  runLogistic,
} from '../src/core/math/experiments';
import type { AstNode } from '../src/core/math/expression';

const evalAstAt = (ast: AstNode, x: number) => evaluateAst(ast, { x });

describe('safe expression engine', () => {
  it('evaluates arithmetic, implicit multiplication, constants and functions', () => {
    const ast = parseExpression('2x + sin(pi / 2) + max(2, 3)');
    expect(evaluateAst(ast, { x: 3 })).toBeCloseTo(10, 10);
    expect(compileExpression('x^2 + sqrt(16)')({ x: 4 })).toBe(20);
    expect(compileExpression('2pi')({})).toBeCloseTo(Math.PI * 2, 10);
    expect([...extractVariables(parseExpression('a * b + sin(a) + 2c'))].sort()).toEqual(['a', 'b', 'c']);
  });

  it('rejects code-like input and unknown functions without eval', () => {
    expect(() => parseExpression('alert(1)')).toThrow(ExpressionError);
    expect(() => parseExpression('window.location')).toThrow();
    expect(() => parseExpression('x +')).toThrow(ExpressionError);
    expect(compileExpression('1/0')({})).toBe(Infinity);
  });
});

describe('symbolic calculus', () => {
  it('differentiates polynomials and composites', () => {
    const d = differentiate(parseExpression('x^3 + 2*x^2 + 5'), 'x');
    expect(astToString(d)).toBeTruthy();
    expect(evalAstAt(d, 2)).toBeCloseTo(20, 8); // 3*2^2 + 4*2
    const sinDerivative = differentiate(parseExpression('sin(x^2)'), 'x');
    expect(evalAstAt(sinDerivative, Math.sqrt(Math.PI / 2))).toBeCloseTo(0, 6);
  });

  it('supports nth derivatives, substitution, simplification and numeric checks', () => {
    const ast = parseExpression('sin(x)');
    const third = nthDerivative(ast, 3, 'x');
    expect(evalAstAt(third, 0)).toBeCloseTo(-1, 8);
    expect(numericDerivative(Math.sin, 0)).toBeCloseTo(1, 5);

    const layers = compileDerivatives('exp(x) * x', 2, 'x');
    expect(layers).toHaveLength(3);
    expect(layers[2].fn({ x: 1 })).toBeCloseTo(3 * Math.E, 6);

    const simplified = simplify(parseExpression('0 * x + x - x'));
    expect(evaluateAst(simplified, { x: 99 })).toBeCloseTo(0, 10);
    const substituted = substitute(parseExpression('x^2 + y'), 'y', parseExpression('2*x'));
    expect(evaluateAst(substituted, { x: 3 })).toBe(15);
  });

  it('probes limits and classifies finite, infinite and undefined behavior', () => {
    const finite = probeLimit('sin(x)/x', 0, 'both');
    expect(finite.behavior).toBe('finite');
    expect(finite.estimate).toBeCloseTo(1, 4);

    expect(probeLimit('1/x', 0, 'right').behavior).toBe('infinity');
    expect(probeLimit('1/x', 0, 'left').behavior).toBe('negative-infinity');
    expect(probeLimit('sqrt(x)', 0, 'left').behavior).toBe('undefined');

    const samples = sampleFunction((x) => x * x, 0, 2, 4);
    expect(samples).toHaveLength(5);
    expect(samples[4].y).toBe(4);
  });
});

describe('sequences, recursion and logistic chaos', () => {
  it('classifies convergent, divergent, periodic and invalid sequences', () => {
    const convergent = analyzeSequence('0.5 * a', 1, 40);
    expect(convergent.classification).toBe('convergent');
    expect(convergent.estimate).toBeCloseTo(0, 6);

    expect(analyzeSequence('2 * a', 1, 40).classification).toBe('divergent');

    const periodic = analyzeSequence('1 - a', 0.2, 20);
    expect(periodic.classification).toBe('periodic');
    expect(periodic.period).toBe(2);

    expect(analyzeSequence('bad +', 1, 5).classification).toBe('invalid');
  });

  it('computes factorial, fibonacci and hanoi traces', () => {
    expect(factorial(0)).toBe(1);
    expect(factorial(7)).toBe(5040);
    expect(factorialTrace(4).length).toBeGreaterThan(0);
    expect(fibonacciValue(10)).toBe(55);
    const cmp = fibonacciComparison(8);
    expect(cmp.recursiveCalls).toBeGreaterThan(cmp.iterativeSteps);
    expect(hanoiMoves(3)).toHaveLength(7);
    expect(hanoiMoves(3)[0]).toMatchObject({ from: 'A', to: 'C', disk: 1 });
  });

  it('shows stable, periodic and chaotic logistic regimes', () => {
    const stable = runLogistic({ r: 2.8, x0: 0.2, steps: 300 });
    expect(stable.trajectory).toHaveLength(301);
    const last = stable.trajectory.slice(-20).map((p) => p.x);
    expect(Math.max(...last) - Math.min(...last)).toBeLessThan(1e-3);

    const period2 = runLogistic({ r: 3.2, x0: 0.2, steps: 300 });
    expect(detectPeriod(period2.trajectory.map((p) => p.x).slice(-80))).toBe(2);

    expect(lyapunovExponent(2.8, 0.2)).toBeLessThan(0);
    expect(lyapunovExponent(4, 0.2)).toBeGreaterThan(0.3);

    const points = bifurcationPoints(2.8, 4, 24, 60, 20);
    expect(points.length).toBeGreaterThan(24);
    expect(points.some((p) => p.r > 3.99)).toBe(true);
    expect(points.every((p) => Number.isFinite(p.x))).toBe(true);
  });
});
