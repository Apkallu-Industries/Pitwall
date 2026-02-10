angular.module('positionField', []).component('positionField', {
    bindings: {
        entry: '<',
        selectedCarClass: '<'
    },
    templateUrl: 'src/components/positionfield/positionfield.html',
    controller: function(broadcastService) {
        var ctrl = this;

        this.getPosition = function(entry) {
            return broadcastService.isMixedClassMode(ctrl.selectedCarClass)
                ? _.get(entry, 'position')
                : _.get(entry, 'classPosition')
        }

        this.getPosition1 = function getNumberWithOrdinal(entry) {
            var s = [,"st", "nd", "rd"];
            var    v = entry % 100;
            var r = broadcastService.isMixedClassMode(ctrl.selectedCarClass)
                ? _.get(entry, 'position')
                : _.get(entry, 'classPosition');
            var res = s[r%100>>3^1&&r%10]|| 'th'
            return res
        }
    }
});
