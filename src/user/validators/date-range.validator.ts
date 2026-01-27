import { registerDecorator, ValidationOptions, ValidationArguments } from 'class-validator';

/**
 * Decorador IsAfterDate
 *
 * @param property - Nombre de la propiedad con la que se debe comparar
 * @param validationOptions - Opciones de validación
 * @returns - PropertyDecorator
 */
export function IsAfterDate(property: string, validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isAfterDate',
      target: object.constructor,
      propertyName: propertyName,
      constraints: [property],
      options: validationOptions,
      validator: {
        validate(value: Date, args: ValidationArguments) {
          const [relatedPropertyName] = args.constraints as [string];
          const relatedValue = (args.object as Record<string, Date>)[relatedPropertyName];

          if (!value || !relatedValue) return true;

          return new Date(value) > new Date(relatedValue);
        },
        defaultMessage(args: ValidationArguments) {
          const [relatedPropertyName] = args.constraints as [string];
          return `${propertyName} debe ser posterior a ${relatedPropertyName}`;
        },
      },
    });
  };
}
