import { Box, type BoxProps } from './Box';

/**
 * The card of DESIGN.md: white, a 1px `line` border and an almost invisible
 * shadow. Borders do the real work.
 */
export const Card = ({ bg = 'surface0', radius = 'lg', border = true, shadow = 'card', p = 4, ...rest }: BoxProps) => {
  return <Box bg={bg} radius={radius} border={border} shadow={shadow} p={p} {...rest} />;
};
