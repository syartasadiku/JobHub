import React, { useState, useEffect } from 'react';

const ShowContractsOfEmployees = () => {
  const [shtators, setShtators] = useState([]);
  const [shtatorrefs, setShtatorrefs] = useState([]);
  const [selectedShtator, setSelectedShtator] = useState('');
  const [filteredShtatorrefs, setFilteredShtatorrefs] = useState([]);

  // Fetch Shtators and Shtatorrefs when the component mounts
  useEffect(() => {
    const fetchShtators = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/shtator');
        const data = await response.json();
        setShtators(data);
      } catch (error) {
        console.error('Error fetching Shtators:', error);
      }
    };

    const fetchShtatorrefs = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/shtatorref');
        const data = await response.json();
        setShtatorrefs(data);
      } catch (error) {
        console.error('Error fetching Shtatorrefs:', error);
      }
    };

    fetchShtators();
    fetchShtatorrefs();
  }, []);

  // Filter Shtatorrefs whenever the selected Shtator changes
  useEffect(() => {
    const filtered = shtatorrefs.filter(
      (shtatorref) => shtatorref.ShtatorId === Number(selectedShtator)
    );
    setFilteredShtatorrefs(filtered);
  }, [selectedShtator, shtatorrefs]);

  return (
    <div>
      <h1>Show Contracts of Employees</h1>
      <div>
        <label>
          Select Shtator:
          <select
            value={selectedShtator}
            onChange={(e) => setSelectedShtator(e.target.value)}
          >
            <option value="" disabled>
              Select an Shtator
            </option>
            {shtators.map((shtator) => (
              <option key={shtator.id} value={shtator.id}>
                {shtator.shtatorFullName}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ul>
        {filteredShtatorrefs.length > 0 ? (
          filteredShtatorrefs.map((shtatorref) => (
            <li key={shtatorref.id}>
              Name: {shtatorref.ShtatorrefName} <br />
              Start Date: {new Date(shtatorref.ShtatorrefStartDate).toLocaleDateString()} <br />
              Shtator ID: {shtatorref.ShtatorId || 'N/A'}
            </li>
          ))
        ) : (
          <li>No contracts found for the selected Shtator.</li>
        )}
      </ul>
    </div>
  );
};

export default ShowContractsOfEmployees;
