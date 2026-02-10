/**
 * VSET XML Generator
 * Generates PMR-compatible .vset XML files from setup data
 */

import { PMRSetupMapper } from './pmr-setup-mapper.js';

/**
 * Generate .vset XML file content
 * @param {object} setupData - Setup configuration object
 * @param {object} metadata - Setup metadata (name, track, car, etc.)
 * @returns {string} XML content
 */
export function generateVsetXml(setupData, metadata = {}) {
  // Start with default parameters
  const params = { ...PMRSetupMapper.getDefaultParameters() };
  
  // Map AI setup to PMR parameters and merge
  const mappedParams = PMRSetupMapper.mapToParameters(setupData);
  Object.assign(params, mappedParams);

  
  // Build XML - CRITICAL: PMR uses non-standard XML with attributes in closing tag
  let xml = '<?xml version="1.0" encoding="utf-8" standalone="no"?>\n';
  xml += '<table name="VehicleSetupSettings" type="table">\n';
  xml += '    <parameters>\n';
  
  // Add all parameters
  for (const [key, value] of Object.entries(params)) {
    xml += `        <param name="${key}" type="number" value="${value}"/>\n`;
  }
  
  xml += '    </parameters>\n';
  // CRITICAL: PMR requires closing tag to match opening tag EXACTLY (non-standard XML)
  xml += '</table name="VehicleSetupSettings" type="table">\n';
  
  return xml;
}

/**
 * Generate filename for .vset file
 * @param {object} metadata - Setup metadata
 * @returns {string} Filename
 */
export function generateVsetFilename(metadata) {
  const {
    carName = 'Unknown_Car',
    trackName = 'Unknown_Track',
    variant = 'Setup'
  } = metadata;
  
  // Clean names for filename
  const cleanCar = carName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const cleanTrack = trackName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const cleanVariant = variant.replace(/[^a-zA-Z0-9_-]/g, '_');
  
  return `ID_${cleanCar}-${cleanTrack}-${cleanVariant}.vset`;
}

/**
 * Download .vset file to user's system
 * @param {string} xmlContent - XML file content
 * @param {string} filename - Filename
 */
export function downloadVsetFile(xmlContent, filename) {
  const blob = new Blob([xmlContent], { type: 'application/xml' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Generate multiple .vset files for different variants
 * @param {array} configurations - Array of setup configurations
 * @param {object} baseMetadata - Base metadata for all setups
 * @returns {array} Array of {filename, xml} objects
 */
export function generateMultipleVsets(configurations, baseMetadata) {
  return configurations.map(config => {
    const metadata = {
      ...baseMetadata,
      variant: config.variant || config.name || 'Setup'
    };
    
    const xml = generateVsetXml(config, metadata);
    const filename = generateVsetFilename(metadata);
    
    return { filename, xml, metadata };
  });
}

/**
 * Validate .vset XML structure
 * @param {string} xmlContent - XML content to validate
 * @returns {object} {valid: boolean, error: string|null}
 */
export function validateVsetXml(xmlContent) {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlContent, 'application/xml');
    
    // Check for parsing errors
    const parserError = doc.querySelector('parsererror');
    if (parserError) {
      return {
        valid: false,
        error: 'XML parsing error: ' + parserError.textContent
      };
    }
    
    // Check for required structure
    const table = doc.querySelector('table[name="VehicleSetupSettings"]');
    if (!table) {
      return {
        valid: false,
        error: 'Missing VehicleSetupSettings table'
      };
    }
    
    const parameters = table.querySelector('parameters');
    if (!parameters) {
      return {
        valid: false,
        error: 'Missing parameters section'
      };
    }
    
    const params = parameters.querySelectorAll('param');
    if (params.length === 0) {
      return {
        valid: false,
        error: 'No parameters found'
      };
    }
    
    return { valid: true, error: null };
  } catch (error) {
    return {
      valid: false,
      error: 'Validation error: ' + error.message
    };
  }
}

/**
 * Copy .vset file to PMR setups folder
 * @param {string} xmlContent - XML content
 * @param {string} filename - Filename
 * @returns {Promise<object>} {success: boolean, path: string|null, error: string|null}
 */
export async function copyToGameFolder(xmlContent, filename) {
  try {
    // Use IPC to save file to game folder
    if (window.electron?.saveSetupFile) {
      const result = await window.electron.saveSetupFile({
        game: 'PMR',
        filename,
        content: xmlContent
      });
      
      return result;
    } else {
      // Fallback: just download the file
      downloadVsetFile(xmlContent, filename);
      return {
        success: true,
        path: null,
        error: null,
        message: 'File downloaded. Please manually copy to PMR setups folder.'
      };
    }
  } catch (error) {
    return {
      success: false,
      path: null,
      error: error.message
    };
  }
}
