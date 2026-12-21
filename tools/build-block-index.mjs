#!/usr/bin/env node
/**
 * Writes the static indexes of the free skills from the code, so a design agent without a site (a design canvas, a
 * mockup) knows every token step, block, block style and pattern:
 *
 * - skills/leitvia-page/references/blocks.md: the blocks of Leitvia Studio with the attributes and supports that shape
 *   their look, every block style of the theme and of Studio, and every pattern of the theme and of Studio.
 * - The section between the markers in skills/leitvia-design/references/tokens.md: every token step of theme.json with
 *   its value and the purpose the design contract gives it, and the style variations.
 *
 *   node packages/leitvia-skills/tools/build-block-index.mjs          writes the files
 *   node packages/leitvia-skills/tools/build-block-index.mjs --check  exits with 1 when a file is out of date
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, THEME, patternFiles, patternHeader, themeJson } from '../../../scripts/lib/theme-files.mjs';

const SKILLS = join( ROOT, 'packages', 'leitvia-skills', 'skills' );
const STUDIO = join( ROOT, 'packages', 'leitvia-studio' );
export const BLOCKS = join( SKILLS, 'leitvia-page', 'references', 'blocks.md' );
export const TOKENS = join( SKILLS, 'leitvia-design', 'references', 'tokens.md' );
export const START = '<!-- generated: token steps, node packages/leitvia-skills/tools/build-block-index.mjs -->';
export const END = '<!-- /generated: token steps -->';

const json = ( path ) => JSON.parse( readFileSync( path, 'utf8' ) );
const cell = ( text ) => String( text ?? '' ).replaceAll( '|', '\\|' ).replace( /\s+/g, ' ' ).trim();
const row = ( cells ) => `| ${ cells.map( cell ).join( ' | ' ) } |`;
const table = ( head, rows ) => [ row( head ), `|${ head.map( () => '---' ).join( '|' ) }|`, ...rows.map( row ) ].join( '\n' );
const code = ( text ) => ( text ? `\`${ text }\`` : '' );
const walk = ( dir ) => readdirSync( dir, { recursive: true, withFileTypes: true } ).filter( ( e ) => e.isFile() ).map( ( e ) => join( e.parentPath, e.name ) );

// Numbers that are content, not look: coordinates, prices, IDs, scores.
const CONTENT = new Set( [ 'lat', 'lng', 'previewId', 'monthly', 'yearly', 'rating', 'planIndex', 'highlightRow', 'highlight' ] );
const SUPPORTS = [ 'align', 'color', 'typography', 'spacing', '__experimentalBorder', 'shadow', 'layout' ];

/**
 * Attributes of a block that change its look: choices (enum), switches, numbers and the icon, never text from the
 * markup (source) or content numbers.
 *
 * @param {Object} attributes Attributes of block.json.
 * @return {string} Names with their choices or default.
 */
export function designAttributes( attributes = {} ) {
	return Object.entries( attributes )
		.filter( ( [ name, a ] ) => ! a.source && ! CONTENT.has( name ) && ( a.enum || [ 'boolean', 'number', 'integer' ].includes( a.type ) || 'icon' === name ) )
		.map( ( [ name, a ] ) => {
			if ( a.enum ) {
				return `\`${ name }\`: ${ a.enum.map( ( v ) => ( '' === v ? '(none)' : v ) ).join( ', ' ) }`;
			}
			return undefined === a.default ? `\`${ name }\`` : `\`${ name }\` (${ JSON.stringify( a.default ) })`;
		} )
		.join( '; ' );
}

/**
 * Block styles a PHP file registers with register_block_style(): literal calls, and calls in a loop over a constant
 * (block => names, or name => blocks) or over a $labels array next to a literal block name. Labels come from the
 * name => __( 'Label' ) pairs of the file.
 *
 * @param {string} php File.
 * @return {Array<{block: string, name: string, label: string}>} Styles in the order of the file.
 */
export function phpStyles( php ) {
	const labels = Object.fromEntries( [ ...php.matchAll( /'([a-z0-9-]+)'\s*=>\s*__\(\s*'([^']+)'/g ) ].map( ( m ) => [ m[ 1 ], m[ 2 ] ] ).reverse() );
	const found = [];
	for ( const call of php.matchAll( /register_block_style\(\s*(\$\w+|'[^']+'),\s*array\(\s*'name'\s*=>\s*(\$\w+|'[^']+')\s*,?(?:\s*'label'\s*=>\s*__\(\s*'([^']+)')?/g ) ) {
		const [ block, name ] = [ call[ 1 ], call[ 2 ] ].map( ( v ) => ( v.startsWith( "'" ) ? v.slice( 1, -1 ) : null ) );
		if ( block && name ) {
			found.push( { block, name, label: call[ 3 ] } );
			continue;
		}
		const before = php.slice( 0, call.index );
		const loops = [ ...before.matchAll( /foreach \( (self::\w+|\$\w+) as /g ) ].map( ( m ) => m[ 1 ] );
		if ( block && '$labels' === loops.at( -1 ) ) {
			const list = [ ...before.matchAll( /\$labels\s*=\s*array\(([\s\S]*?)\);/g ) ].pop()[ 1 ];
			[ ...list.matchAll( /'([a-z0-9-]+)'\s*=>/g ) ].forEach( ( m ) => found.push( { block, name: m[ 1 ] } ) );
			continue;
		}
		// The nearest loop over a constant; an inner loop runs over its values.
		const loop = loops.findLast( ( l ) => l.startsWith( 'self::' ) );
		const constant = loop && php.match( new RegExp( `const ${ loop.slice( 6 ) } = array\\(([\\s\\S]*?)\\n\\t\\);` ) )?.[ 1 ];
		if ( ! constant ) {
			throw new Error( `register_block_style() with ${ call[ 1 ] }, ${ call[ 2 ] } that the index cannot read; extend phpStyles()` );
		}
		for ( const [ , key, values ] of constant.matchAll( /'([a-z0-9/-]+)'\s*=>\s*array\(([^)]*)\)/g ) ) {
			const items = [ ...values.matchAll( /'([a-z0-9/-]+)'/g ) ].map( ( m ) => m[ 1 ] );
			items.forEach( ( item ) => found.push( key.includes( '/' ) ? { block: key, name: item } : { block: item, name: key } ) );
		}
	}
	return found.map( ( style ) => ( { ...style, label: style.label ?? labels[ style.name ] ?? '' } ) );
}

/** Blocks of Studio with their block.json. */
const studioBlocks = () => walk( join( STUDIO, 'src', 'blocks' ) ).filter( ( f ) => 'block.json' === basename( f ) ).map( json ).sort( ( a, b ) => a.name.localeCompare( b.name ) );

/** Block styles of Studio: block.json styles and register_block_style() in includes/. */
function studioStyles() {
	const fromJson = studioBlocks().flatMap( ( b ) => ( b.styles ?? [] ).filter( ( s ) => ! s.isDefault && 'default' !== s.name ).map( ( s ) => ( { block: b.name, name: s.name, label: s.label } ) ) );
	const fromPhp = walk( join( STUDIO, 'includes' ) ).filter( ( f ) => f.endsWith( '.php' ) ).sort().flatMap( ( f ) => phpStyles( readFileSync( f, 'utf8' ) ) );
	return [ ...fromJson, ...fromPhp ];
}

/** Patterns of Studio: slug, title and categories of the returned array. */
function studioPatterns() {
	return readdirSync( join( STUDIO, 'patterns' ) ).filter( ( f ) => f.endsWith( '.php' ) ).sort().map( ( f ) => {
		const src = readFileSync( join( STUDIO, 'patterns', f ), 'utf8' );
		return {
			slug: `leitvia-studio/${ basename( f, '.php' ) }`,
			title: src.match( /'title'\s*=>\s*__\(\s*'([^']*)'/ )?.[ 1 ],
			categories: [ ...( src.match( /'categories'\s*=>\s*array\(([^)]*)\)/ )?.[ 1 ] ?? '' ).matchAll( /'([a-z-]+)'/g ) ].map( ( m ) => m[ 1 ] ).join( ', ' ),
		};
	} );
}

/**
 * The index of blocks, block styles and patterns.
 *
 * @return {string} Markdown.
 */
export function blocksMarkdown() {
	const contract = json( join( THEME, 'leitvia-contract.json' ) );
	const meta = new Map( [ ...contract.patterns, ...contract.studioPatterns ].map( ( p ) => [ p.slug, p ] ) );
	const facets = ( slug ) => {
		const p = meta.get( slug );
		return p ? [ p.area, p.composition.role, p.composition.tone, p.composition.density ] : [ '', '', '', '' ];
	};
	const blocks = studioBlocks();
	const styles = [ ...contract.blockStyles.map( ( s ) => [ s.block, s.name, 'Theme', s.purpose ] ), ...studioStyles().map( ( s ) => [ s.block, s.name, 'Studio', s.label ] ) ]
		.sort( ( a, b ) => a[ 0 ].localeCompare( b[ 0 ] ) || a[ 1 ].localeCompare( b[ 1 ] ) );
	const theme = patternFiles().map( ( f ) => patternHeader( f ) ).filter( ( h ) => h.Slug ).sort( ( a, b ) => a.Slug.localeCompare( b.Slug ) );
	const studio = studioPatterns();
	return `# Blocks, block styles and patterns

Generated by \`packages/leitvia-skills/tools/build-block-index.mjs\` from block.json, the block style registrations and the pattern files of the theme and of Leitvia Studio. Do not edit; run the tool.

Use it to map a design to Leitvia before a site is connected, for example in a design canvas ([design canvas](../../leitvia-design/references/design-canvas.md)). On a site, \`leitvia/list-blocks\`, \`leitvia/list-patterns\` and \`leitvia/get-contract\` are the source; they also list the blocks, styles and patterns of add-ons. Every section of a design is one pattern of the list below; a look inside a section is a block style when one fits, a site style for the child theme when none does ([deviations](deviations.md)).

## Blocks of Leitvia Studio

${ blocks.length } blocks. Design attributes are the choices, switches and numbers that change the look; texts, links and lists are left out. Supports are the design settings of the editor (color, typography, spacing, border, shadow, align, layout); set them with presets of the contract only.

${ table( [ 'Block', 'Title', 'Inside', 'What it is', 'Design attributes', 'Supports' ], blocks.map( ( b ) => [
	code( b.name ),
	b.title,
	( b.parent ?? b.ancestor ?? [] ).map( code ).join( ', ' ),
	b.description,
	designAttributes( b.attributes ),
	SUPPORTS.filter( ( s ) => b.supports?.[ s ] ).map( ( s ) => s.replace( '__experimentalBorder', 'border' ) ).join( ', ' ),
] ) ) }

## Block styles

${ styles.length } styles. Set a style with \`className\` \`is-style-<style>\` on the block. Theme styles carry the purpose of the design contract, Studio styles their label.

${ table( [ 'Block', 'Style', 'From', 'Purpose or label' ], styles.map( ( [ block, name, from, text ] ) => [ code( block ), code( name ), from, text ] ) ) }

## Patterns of the theme

${ theme.length } patterns. Area, role, tone and density come from the design contract (\`contract.patterns\`); compose pages from them with \`leitvia/compose-page\` ([composition](composition.md)).

${ table( [ 'Pattern', 'Title', 'Categories', 'Area', 'Role', 'Tone', 'Density' ], theme.map( ( h ) => [ code( h.Slug ), h.Title, h.Categories, ...facets( h.Slug ) ] ) ) }

## Patterns of Leitvia Studio

${ studio.length } patterns. Header and mega menu patterns start template parts (header, mega menu panel) and carry no section facets.

${ table( [ 'Pattern', 'Title', 'Categories', 'Area', 'Role', 'Tone', 'Density' ], studio.map( ( p ) => [ code( p.slug ), p.title, p.categories, ...facets( p.slug ) ] ) ) }
`;
}

/**
 * The generated section of tokens.md: every token step with value and purpose, and the style variations.
 *
 * @return {string} Markdown between START and END, markers included.
 */
export function tokensMarkdown() {
	const contract = json( join( THEME, 'leitvia-contract.json' ) );
	const s = themeJson().settings;
	const purpose = ( group, slug ) => contract.roles[ group ]?.find( ( r ) => r.slug === slug )?.purpose ?? '';
	const steps = ( group, presets, value ) => presets.map( ( p ) => [ group, code( p.slug ), value( p ), purpose( group, p.slug ) ] );
	const fluid = ( p ) => ( p.fluid ? `${ p.fluid.min } to ${ p.fluid.max } (fluid)` : p.size );
	const grouped = [
		...steps( 'color', s.color.palette, ( p ) => p.color ),
		...steps( 'fontSize', s.typography.fontSizes, fluid ),
		...steps( 'fontFamily', s.typography.fontFamilies, ( p ) => p.fontFamily ),
		...steps( 'spacing', s.spacing.spacingSizes, ( p ) => p.size ),
		...steps( 'radius', s.border.radiusSizes, ( p ) => p.size ),
		...steps( 'shadow', s.shadow.presets, ( p ) => p.shadow ),
	];
	return `${ START }
### Token steps

Every step of the theme with its default value (theme.json) and its purpose (\`contract.roles\`). A token set changes values, never the steps: there is no size between two steps and no ninth spacing. In a design, name each style, variable or swatch exactly like its slug (\`heading-m\`, \`spacing l\`, \`radius s\`).

${ table( [ 'Group', 'Slug', 'Default value', 'Purpose' ], grouped ) }

Layout: text width (\`contentSize\`) ${ s.layout.contentSize }, wide bands (\`wideSize\`) ${ s.layout.wideSize }, one left edge for every page; a token set may set \`size.content\` and \`size.wide\` ([widths](widths.md)). Optional roles a set may add: colors ${ contract.optionalRoles.color.map( ( r ) => code( r.slug ) ).join( ', ' ) }; font weights ${ contract.optionalRoles.fontWeight.map( ( r ) => code( r.slug ) ).join( ', ' ) }; ${ code( 'iconStroke' ) }; ${ code( 'eyebrowCase' ) } (\`none\` or \`uppercase\`).

Style variations (\`contract.variations\`): ${ contract.variations.map( ( v ) => `${ code( v.slug ) } (${ [ v.kind, v.scheme ].filter( Boolean ).join( ', ' ) })` ).join( ', ' ) }.
${ END }`;
}

/**
 * Files with their wanted content.
 *
 * @return {Object<string, string>} Content by absolute path.
 */
export function build() {
	const tokens = readFileSync( TOKENS, 'utf8' );
	const from = tokens.indexOf( START );
	const to = tokens.indexOf( END );
	if ( from < 0 || to < from ) {
		throw new Error( `${ TOKENS } needs the markers ${ START } and ${ END }` );
	}
	return {
		[ BLOCKS ]: blocksMarkdown(),
		[ TOKENS ]: tokens.slice( 0, from ) + tokensMarkdown() + tokens.slice( to + END.length ),
	};
}

/**
 * Files that differ from what the code says.
 *
 * @return {string[]} Paths relative to the repository.
 */
export function stale() {
	return Object.entries( build() ).filter( ( [ path, text ] ) => ! existsSync( path ) || readFileSync( path, 'utf8' ) !== text ).map( ( [ path ] ) => path.slice( ROOT.length + 1 ).replaceAll( '\\', '/' ) );
}

if ( process.argv[ 1 ] && fileURLToPath( import.meta.url ) === resolve( process.argv[ 1 ] ) ) {
	if ( process.argv.includes( '--check' ) ) {
		const paths = stale();
		if ( paths.length ) {
			console.error( `Out of date: ${ paths.join( ', ' ) }. Run node packages/leitvia-skills/tools/build-block-index.mjs` );
			process.exit( 1 );
		}
		console.log( 'The block index and the token steps of the skills are up to date.' );
	} else {
		for ( const [ path, text ] of Object.entries( build() ) ) {
			writeFileSync( path, text );
		}
		console.log( 'Wrote the block index and the token steps.' );
	}
}
