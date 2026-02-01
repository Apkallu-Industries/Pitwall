angular.module('controlpanel.settingGroup', []).component('settingGroup', {
    bindings: {
        config: '<',
        showToggle: '<?',
        showMinimized: '<?'
    },
    templateUrl: 'src/components/settinggroup/settinggroup.html',
    transclude: true,
    controller: function($scope) {
        var ctrl = this;

        this.toggleGroup = function() {
            $scope.$emit('SETTINGGROUP:GROUP_TOGGLED', ctrl.config);
        }
    }
});
