import { validateCanvasSuggestions } from '../src/business-model/canvas-generation.schema';
import { canvasKeys } from '../src/business-model/canvas.dto';
describe('Generated canvas schema', () => {
  const valid = () => Object.fromEntries(canvasKeys.map(key => [key, `  Suggested ${key}  `]));
  it('accepts exactly nine sections and trims them', () => {
    expect(validateCanvasSuggestions(valid()).channels).toBe('Suggested channels');
  });
  it.each([null, [], {}, { ...valid(), extra: 'Unexpected' }, { ...valid(), channels: '' }, { ...valid(), channels: 3 }, { ...valid(), channels: 'x'.repeat(3001) }, { ...valid(), channels: 'Based on record 12345678-1234-1234-1234-123456789abc' }])('rejects invalid generated suggestions', value => {
    expect(() => validateCanvasSuggestions(value)).toThrow('Invalid evaluation');
  });
});
