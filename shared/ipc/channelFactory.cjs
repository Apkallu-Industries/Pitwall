/**
 * ChannelFactory - IPC Namespacing Utility
 * 
 * Ensures consistent channel naming across different game applications.
 */

class ChannelFactory {
  /**
   * Namespaces a channel for a specific game
   * @param {string} game - 'iracing', 'acc', 'pmr', etc.
   * @param {string} channel - The base channel name
   */
  static game(game, channel) {
    return `${game}:${channel}`;
  }

  /**
   * Common namespaced channels
   */
  static telemetryUpdate(game) { return this.game(game, 'telemetryUpdate'); }
  static sessionContext(game) { return this.game(game, 'sessionContext'); }
  static lapComplete(game) { return this.game(game, 'lapComplete'); }
  static analysisUpdated(game) { return this.game(game, 'analysisUpdated'); }
}

module.exports = ChannelFactory;
