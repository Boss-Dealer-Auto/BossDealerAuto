import type { SchemaObject } from '@nestjs/swagger';

export const vehicleInputSchema: SchemaObject = {
  type: 'object',
  required: ['make', 'model', 'year', 'price'],
  additionalProperties: false,
  properties: {
    make: { type: 'string', maxLength: 100, example: 'Toyota' },
    model: { type: 'string', maxLength: 100, example: 'Camry' },
    trim: { type: 'string', nullable: true },
    year: { type: 'integer', minimum: 1886, example: 2022 },
    price: { oneOf: [{ type: 'number', minimum: 0 }, { type: 'string', pattern: '^\\d{1,13}(\\.\\d{1,2})?$' }], example: '15000000.00' },
    currency: { type: 'string', pattern: '^[A-Z]{3}$', default: 'NGN' },
    mileage: { type: 'integer', minimum: 0, nullable: true },
    condition: { type: 'string', nullable: true },
    transmission: { type: 'string', nullable: true },
    fuelType: { type: 'string', nullable: true },
    engine: { type: 'string', nullable: true },
    colour: { type: 'string', nullable: true },
    vin: { type: 'string', nullable: true, description: 'Internal staff field; omitted from public responses.' },
    location: { type: 'string', nullable: true },
    description: { type: 'string', nullable: true },
    features: { type: 'array', items: { type: 'string' }, nullable: true },
    featureGroups: { type: 'object', nullable: true, additionalProperties: { type: 'array', items: { type: 'string' } }, description: 'Keys: performance, comfort, safety, climate. Grouped features visible on the public vehicle page.' },
    isFeatured: { type: 'boolean', default: false },
  },
};

export const imageSchema: SchemaObject = {
  type: 'object', required: ['url', 'cloudinaryPublicId'], additionalProperties: false,
  properties: { url: { type: 'string', format: 'uri', example: 'https://res.cloudinary.com/example/image/upload/car.jpg' }, cloudinaryPublicId: { type: 'string', example: 'vehicles/car' } },
};
